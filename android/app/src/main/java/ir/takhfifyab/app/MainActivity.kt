package ir.takhfifyab.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.ValueCallback
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import androidx.webkit.WebViewAssetLoader
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private lateinit var securePrefs: SharedPreferences
    private val ioExecutor = Executors.newCachedThreadPool()

    private var pendingGeoOrigin: String? = null
    private var pendingGeoCallback: GeolocationPermissions.Callback? = null
    private var pendingWebPermissionRequest: PermissionRequest? = null
    private var pendingFileCallback: ValueCallback<Array<Uri>>? = null
    private var pendingBackupContent: String? = null
    @Volatile
    private var pendingAlertPayload: String? = null
    @Volatile
    private var activityDestroyed = false

    private val cookieStore = mutableListOf<Cookie>()

    private val sharedCookieJar = object : CookieJar {
        override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
            val now = System.currentTimeMillis()
            synchronized(cookieStore) {
                cookieStore.removeAll { it.expiresAt < now }
                for (c in cookies) {
                    cookieStore.removeAll { it.name == c.name && it.domain == c.domain && it.path == c.path }
                    if (c.expiresAt >= now) cookieStore.add(c)
                }
            }
        }

        override fun loadForRequest(url: HttpUrl): List<Cookie> {
            val now = System.currentTimeMillis()
            synchronized(cookieStore) {
                cookieStore.removeAll { it.expiresAt < now }
                return cookieStore.filter { it.matches(url) }
            }
        }
    }

    private val httpClient: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(25, TimeUnit.SECONDS)
            .writeTimeout(20, TimeUnit.SECONDS)
            .followRedirects(true)
            .followSslRedirects(true)
            .cookieJar(sharedCookieJar)
            .build()
    }

    private val noRedirectClient: OkHttpClient by lazy {
        httpClient.newBuilder()
            .followRedirects(false)
            .followSslRedirects(false)
            .cookieJar(CookieJar.NO_COOKIES)
            .build()
    }

    private val locationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { result ->
        val granted = result[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            result[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        pendingGeoCallback?.invoke(pendingGeoOrigin, granted, false)
        pendingGeoOrigin = null
        pendingGeoCallback = null
    }

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        runOnUiThread {
            if (!activityDestroyed && !isDestroyed) {
                webView.evaluateJavascript(
                    "window.__takhfifOnNotifPermission && window.__takhfifOnNotifPermission(${if (granted) "true" else "false"})",
                    null
                )
            }
        }
    }

    private val mediaPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { _ ->
        val req = pendingWebPermissionRequest
        pendingWebPermissionRequest = null
        if (req == null) return@registerForActivityResult
        val granted = req.resources.filter { res ->
            when (res) {
                PermissionRequest.RESOURCE_AUDIO_CAPTURE ->
                    ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
                else -> false
            }
        }
        if (granted.isNotEmpty()) {
            req.grant(granted.toTypedArray())
        } else {
            req.deny()
        }
    }

    // Handles <input type="file"> inside the WebView (backup JSON).
    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val cb = pendingFileCallback
        pendingFileCallback = null
        if (result.resultCode == RESULT_OK && result.data != null) {
            val uris = mutableListOf<Uri>()
            result.data?.data?.let { uris.add(it) }
            val clip = result.data?.clipData
            if (clip != null) {
                for (i in 0 until clip.itemCount) uris.add(clip.getItemAt(i).uri)
            }
            if (uris.isNotEmpty()) cb?.onReceiveValue(uris.toTypedArray()) else cb?.onReceiveValue(null)
        } else {
            cb?.onReceiveValue(null)
        }
    }

    // Saves the complete backup JSON file through Android's document picker.
    private val saveBackupLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val content = pendingBackupContent
        pendingBackupContent = null
        if (result.resultCode == RESULT_OK && result.data?.data != null && content != null) {
            val uri = result.data!!.data!!
            ioExecutor.execute {
                val ok = try {
                    contentResolver.openOutputStream(uri)?.use { out ->
                        out.write(content.toByteArray(Charsets.UTF_8))
                    } != null
                } catch (_: Throwable) {
                    false
                }
                runOnUiThread {
                    if (!activityDestroyed && !isDestroyed) {
                        val msg = if (ok) "فایل پشتیبان کامل ذخیره شد" else "ذخیره فایل پشتیبان ناموفق بود"
                        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
                    }
                }
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        captureAlertIntent(intent)
        securePrefs = createSecurePrefs()
        val nightMode = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        val initialBarColor = if (nightMode) Color.parseColor("#141b29") else Color.parseColor("#ffffff")

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(initialBarColor)
        }
        webView = WebView(this)
        rootContainer.addView(
            webView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )
        setContentView(rootContainer)

        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = !nightMode
            isAppearanceLightNavigationBars = !nightMode
        }

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
        ViewCompat.requestApplyInsets(rootContainer)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/") { path ->
                val cleanPath = if (path.isBlank() || path == "/") "index.html" else path.trimStart('/')
                try {
                    val mime = when {
                        cleanPath.endsWith(".html") -> "text/html"
                        cleanPath.endsWith(".js") -> "text/javascript"
                        cleanPath.endsWith(".css") -> "text/css"
                        cleanPath.endsWith(".json") || cleanPath.endsWith(".webmanifest") -> "application/json"
                        cleanPath.endsWith(".svg") -> "image/svg+xml"
                        cleanPath.endsWith(".png") -> "image/png"
                        cleanPath.endsWith(".jpg") || cleanPath.endsWith(".jpeg") -> "image/jpeg"
                        cleanPath.endsWith(".woff2") -> "font/woff2"
                        else -> "application/octet-stream"
                    }
                    val stream = assets.open("www/$cleanPath")
                    WebResourceResponse(mime, "UTF-8", stream)
                } catch (_: Throwable) {
                    null
                }
            }
            .build()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setGeolocationEnabled(true)
            cacheMode = WebSettings.LOAD_DEFAULT
            textZoom = 100
        }

        webView.addJavascriptInterface(NativeBridge(), "TakhfifNative")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val url = request.url
                if (url.host == "appassets.androidplatform.net") return false
                openExternal(url.toString())
                return true
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(
                origin: String?,
                callback: GeolocationPermissions.Callback?
            ) {
                if (origin == null || callback == null) return
                val hasFine = ContextCompat.checkSelfPermission(
                    this@MainActivity,
                    Manifest.permission.ACCESS_FINE_LOCATION
                ) == PackageManager.PERMISSION_GRANTED
                val hasCoarse = ContextCompat.checkSelfPermission(
                    this@MainActivity,
                    Manifest.permission.ACCESS_COARSE_LOCATION
                ) == PackageManager.PERMISSION_GRANTED
                if (hasFine || hasCoarse) {
                    callback.invoke(origin, true, false)
                } else {
                    pendingGeoCallback?.invoke(pendingGeoOrigin, false, false)
                    pendingGeoOrigin = origin
                    pendingGeoCallback = callback
                    locationPermissionLauncher.launch(
                        arrayOf(
                            Manifest.permission.ACCESS_FINE_LOCATION,
                            Manifest.permission.ACCESS_COARSE_LOCATION
                        )
                    )
                }
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                pendingFileCallback?.onReceiveValue(null)
                pendingFileCallback = filePathCallback
                return try {
                    val isImage = fileChooserParams?.acceptTypes?.any { it.startsWith("image/", ignoreCase = true) } == true
                    val intent = Intent(if (isImage) Intent.ACTION_GET_CONTENT else Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = if (isImage) "image/*" else "*/*"
                        if (!isImage) {
                            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/json", "text/plain", "application/octet-stream"))
                        }
                    }
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: Throwable) {
                    pendingFileCallback = null
                    filePathCallback?.onReceiveValue(null)
                    false
                }
            }

            override fun onPermissionRequest(request: PermissionRequest?) {
                // Allow only local microphone (voice search)
                if (request == null || request.resources.isEmpty()) return
                val allowed = request.resources.filter {
                    it == PermissionRequest.RESOURCE_AUDIO_CAPTURE
                }
                if (allowed.isEmpty()) {
                    request.deny()
                    return
                }
                val needed = mutableListOf<String>()
                if (allowed.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) &&
                    ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED
                ) {
                    needed.add(Manifest.permission.RECORD_AUDIO)
                }
                if (needed.isEmpty()) {
                    request.grant(allowed.toTypedArray())
                } else {
                    pendingWebPermissionRequest?.deny()
                    pendingWebPermissionRequest = request
                    mediaPermissionLauncher.launch(needed.toTypedArray())
                }
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(window.__takhfifHandleBack ? window.__takhfifHandleBack() : false)"
                ) { handled ->
                    if (handled != "true") {
                        if (webView.canGoBack()) {
                            webView.goBack()
                        } else {
                            finish()
                        }
                    }
                }
            }
        })

        webView.loadUrl("https://appassets.androidplatform.net/index.html")
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (captureAlertIntent(intent)) {
            deliverPendingAlertToWeb()
        }
    }

    private fun captureAlertIntent(intent: Intent?): Boolean {
        val raw = intent?.getStringExtra(DiscountAlertReceiver.EXTRA_ALERT_PAYLOAD) ?: return false
        if (raw.isBlank()) return false
        pendingAlertPayload = raw
        intent.removeExtra(DiscountAlertReceiver.EXTRA_ALERT_PAYLOAD)
        return true
    }

    private fun deliverPendingAlertToWeb() {
        val raw = pendingAlertPayload ?: return
        val quoted = JSONObject.quote(raw)
        runOnUiThread {
            if (!activityDestroyed && !isDestroyed) {
                webView.evaluateJavascript(
                    "window.__takhfifOnDiscountAlert && window.__takhfifOnDiscountAlert($quoted)",
                    null
                )
            }
        }
    }

    private fun hasNotifPermission(): Boolean =
        DiscountAlertReceiver.hasNotificationPermission(this)

    private fun createSecurePrefs(): SharedPreferences {
        return try {
            val masterKey = MasterKey.Builder(this)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            EncryptedSharedPreferences.create(
                this,
                "takhfif_secure_store",
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        } catch (_: Throwable) {
            // Fallback to app-private sandboxed SharedPreferences only if Keystore is unavailable
            getSharedPreferences("takhfif_private_store", MODE_PRIVATE)
        }
    }

    private fun storePackagesForHost(host: String): List<String> {
        val h = host.lowercase()
        return when {
            h.contains("digikalajet") || h.contains("jet.digikala") ->
                listOf("com.digikala.firebolt", "com.digikala.jet", "ir.digikala.jet", "ir.digikalajet.app", "com.digikalajet", "com.digikala")
            h.contains("digikala") ->
                listOf("com.digikala", "com.digikala.diagon", "com.digikala.app", "ir.digikala")
            h.contains("okala") ->
                listOf("com.okala", "com.okala.app", "ir.okala.app", "ir.okala.android")
            h.contains("snapp.market") || h.contains("snappmarket") || h.contains("snapp.express") ->
                listOf("express.snapp.app", "com.snappmarket", "ir.snappmarket", "com.snapp.market")
            h.contains("snappfood") ->
                listOf("com.zoodfood.android", "ir.snappfood")
            h.contains("basalam") ->
                listOf("com.basalam.app")
            else -> emptyList()
        }
    }

    private fun buildAppCandidateUris(uri: Uri): List<Uri> {
        val candidates = mutableListOf<Uri>()
        val host = uri.host.orEmpty().lowercase()
        val path = uri.encodedPath.orEmpty()
        val query = uri.encodedQuery?.let { "?$it" }.orEmpty()

        if (host.contains("digikalajet") || host.contains("jet.digikala")) {
            val withWww = if (host.startsWith("www.")) host else "www.$host"
            val withoutWww = host.removePrefix("www.")
            candidates.add(Uri.parse("https://$withWww$path$query"))
            candidates.add(Uri.parse("https://$withoutWww$path$query"))
            candidates.add(Uri.parse("digikalajet://${path.trimStart('/')}$query"))
            candidates.add(Uri.parse("digikala://jet/${path.trimStart('/')}$query"))
            candidates.add(uri)
        } else if (host.contains("digikala")) {
            // Try custom native scheme FIRST because Android 12+ may disable HTTPS App Links verification
            val dkpMatch = Regex("dkp-(\\d+)", RegexOption.IGNORE_CASE).find(path)
            if (dkpMatch != null) {
                val id = dkpMatch.groupValues[1]
                candidates.add(Uri.parse("digikala://product/dkp-$id/"))
                candidates.add(Uri.parse("digikala://www.digikala.com/product/dkp-$id/"))
                candidates.add(Uri.parse("https://www.digikala.com/product/dkp-$id/"))
            }
            if (path.startsWith("/fresh")) {
                candidates.add(Uri.parse("digikala://fresh"))
            }
            candidates.add(Uri.parse("digikala://www.digikala.com$path$query"))

            // Normalize digikala.com <-> www.digikala.com for App Links fallback
            val altHost = if (host.startsWith("www.")) host.removePrefix("www.") else "www.$host"
            candidates.add(Uri.parse("https://$altHost$path$query"))
            candidates.add(uri)
        } else {
            candidates.add(uri)
        }
        return candidates.distinctBy { it.toString() }
    }

    private fun tryLaunchIntent(intent: Intent): Boolean {
        return try {
            if (intent.resolveActivity(packageManager) != null) {
                startActivity(intent)
                true
            } else {
                false
            }
        } catch (_: Throwable) {
            false
        }
    }

    private fun openExternal(url: String) {
        val safe = url.trim()
        if (safe.startsWith("intent://", ignoreCase = true)) {
            try {
                val parsed = Intent.parseUri(safe, Intent.URI_INTENT_SCHEME).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                if (tryLaunchIntent(parsed)) return
                val fallback = parsed.getStringExtra("browser_fallback_url")
                if (!fallback.isNullOrBlank() && (fallback.startsWith("https://") || fallback.startsWith("http://"))) {
                    openExternal(fallback)
                }
            } catch (_: Throwable) {
                /* ignore */
            }
            return
        }
        if (
            safe.startsWith("digikala://", ignoreCase = true) ||
            safe.startsWith("digikalajet://", ignoreCase = true) ||
            safe.startsWith("okala://", ignoreCase = true)
        ) {
            val viewIntent = Intent(Intent.ACTION_VIEW, Uri.parse(safe)).apply {
                addCategory(Intent.CATEGORY_DEFAULT)
                addCategory(Intent.CATEGORY_BROWSABLE)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            tryLaunchIntent(viewIntent)
            return
        }
        if (!safe.startsWith("https://") && !safe.startsWith("http://") && !safe.startsWith("mailto:")) return
        val uri = Uri.parse(safe)
        if (safe.startsWith("mailto:")) {
            try {
                startActivity(Intent(Intent.ACTION_VIEW, uri).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) })
            } catch (_: ActivityNotFoundException) {
                /* ignore */
            }
            return
        }

        val host = uri.host.orEmpty()
        val knownPackages = storePackagesForHost(host)
        val candidateUris = buildAppCandidateUris(uri)

        // 1) Try launching explicit installed store packages directly (bypasses unverified App Links on Android 12+)
        for (pkg in knownPackages) {
            val isInstalled = try {
                packageManager.getPackageInfo(pkg, 0)
                true
            } catch (_: Throwable) {
                false
            }
            if (!isInstalled) continue

            for (cand in candidateUris) {
                val browsableIntent = Intent(Intent.ACTION_VIEW, cand).apply {
                    setPackage(pkg)
                    addCategory(Intent.CATEGORY_DEFAULT)
                    addCategory(Intent.CATEGORY_BROWSABLE)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                if (tryLaunchIntent(browsableIntent)) return

                val directIntent = Intent(Intent.ACTION_VIEW, cand).apply {
                    setPackage(pkg)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                if (tryLaunchIntent(directIntent)) return
            }
        }

        // 2) Try custom-scheme resolution without locking package (handles renamed/cloned builds)
        for (cand in candidateUris) {
            val scheme = cand.scheme.orEmpty().lowercase()
            if (scheme != "https" && scheme != "http") {
                val schemeIntent = Intent(Intent.ACTION_VIEW, cand).apply {
                    addCategory(Intent.CATEGORY_DEFAULT)
                    addCategory(Intent.CATEGORY_BROWSABLE)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                if (tryLaunchIntent(schemeIntent)) return
            }
        }

        // 3) Try launching any verified non-browser native app (Android 11+)
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R) {
            for (cand in candidateUris) {
                try {
                    val nativeIntent = Intent(Intent.ACTION_VIEW, cand).apply {
                        addCategory(Intent.CATEGORY_BROWSABLE)
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REQUIRE_NON_BROWSER)
                    }
                    startActivity(nativeIntent)
                    return
                } catch (_: Throwable) {
                    // Fall through to browser fallback
                }
            }
        }

        // 4) Graceful fallback: open in the user's browser
        try {
            val browserIntent = Intent(Intent.ACTION_VIEW, uri).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(browserIntent)
        } catch (_: ActivityNotFoundException) {
            /* ignore */
        }
    }

    /**
     * Opens the system package installer for a downloaded APK.
     * Returns "opened" when the installer started, or "settings" when the user must
     * first allow installs from this app (Android 8+).
     */
    private fun openApkInstaller(file: File): String {
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O &&
            !packageManager.canRequestPackageInstalls()
        ) {
            val settingsIntent = Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:$packageName")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(settingsIntent)
            return "settings"
        }
        val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        startActivity(intent)
        return "opened"
    }

    private fun resolveApkCallback(callbackId: String, result: JSONObject) {
        val payload = JSONObject.quote(result.toString())
        val cbId = JSONObject.quote(callbackId)
        runOnUiThread {
            if (!activityDestroyed && !isDestroyed) {
                webView.evaluateJavascript(
                    "window.__takhfifResolveApk && window.__takhfifResolveApk($cbId, $payload)",
                    null
                )
            }
        }
    }

    override fun onDestroy() {
        activityDestroyed = true
        pendingGeoCallback?.invoke(pendingGeoOrigin, false, false)
        pendingGeoCallback = null
        pendingGeoOrigin = null
        pendingWebPermissionRequest?.deny()
        pendingWebPermissionRequest = null
        pendingFileCallback?.onReceiveValue(null)
        pendingFileCallback = null
        ioExecutor.shutdownNow()
        webView.destroy()
        super.onDestroy()
    }

    inner class NativeBridge {

        @JavascriptInterface
        fun isNative(): Boolean = true

        @JavascriptInterface
        fun getAppVersion(): String {
            return try {
                packageManager.getPackageInfo(packageName, 0).versionName ?: "3.7.0"
            } catch (_: Throwable) {
                "3.7.0"
            }
        }

        @JavascriptInterface
        fun getAppVersionCode(): Int {
            return try {
                val info = packageManager.getPackageInfo(packageName, 0)
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.P) {
                    info.longVersionCode.toInt()
                } else {
                    @Suppress("DEPRECATION")
                    info.versionCode
                }
            } catch (_: Throwable) {
                3070001
            }
        }

        @JavascriptInterface
        fun secureGet(key: String): String? = securePrefs.getString(key, null)

        @JavascriptInterface
        fun secureSet(key: String, value: String) {
            securePrefs.edit().putString(key, value).apply()
        }

        @JavascriptInterface
        fun secureDelete(key: String) {
            securePrefs.edit().remove(key).apply()
        }

        @JavascriptInterface
        fun openExternalUrl(url: String) {
            runOnUiThread { openExternal(url) }
        }

        @JavascriptInterface
        fun hasNotificationPermission(): Boolean = hasNotifPermission()

        @JavascriptInterface
        fun requestNotificationPermission() {
            runOnUiThread {
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.TIRAMISU) {
                    if (hasNotifPermission()) {
                        webView.evaluateJavascript(
                            "window.__takhfifOnNotifPermission && window.__takhfifOnNotifPermission(true)",
                            null
                        )
                    } else {
                        notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                    }
                } else {
                    webView.evaluateJavascript(
                        "window.__takhfifOnNotifPermission && window.__takhfifOnNotifPermission(true)",
                        null
                    )
                }
            }
        }

        @JavascriptInterface
        fun configureDiscountAlerts(configJson: String) {
            DiscountAlertReceiver.saveAndSchedule(applicationContext, configJson)
        }

        @JavascriptInterface
        fun getDiscountAlertStatus(): String {
            return DiscountAlertReceiver.getStatusJson(applicationContext)
        }

        @JavascriptInterface
        fun isIgnoringBatteryOptimizations(): Boolean {
            return DiscountAlertReceiver.isIgnoringBatteryOptimizations(applicationContext)
        }

        @JavascriptInterface
        fun openBatteryOptimizationSettings() {
            runOnUiThread {
                val intents = mutableListOf<Intent>()
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.M) {
                    intents.add(
                        Intent(
                            Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                            Uri.parse("package:$packageName")
                        )
                    )
                    intents.add(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
                }
                intents.add(
                    Intent(
                        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:$packageName")
                    )
                )
                for (intent in intents) {
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    if (tryLaunchIntent(intent)) return@runOnUiThread
                }
            }
        }

        @JavascriptInterface
        fun openNotificationSettings() {
            runOnUiThread {
                val intents = mutableListOf<Intent>()
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                    intents.add(
                        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                            putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
                        }
                    )
                }
                intents.add(
                    Intent(
                        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:$packageName")
                    )
                )
                for (intent in intents) {
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    if (tryLaunchIntent(intent)) return@runOnUiThread
                }
            }
        }

        @JavascriptInterface
        fun runDiscountAlertCheckNow() {
            DiscountAlertReceiver.triggerNow(applicationContext, force = true) { statusJson ->
                val quoted = JSONObject.quote(statusJson)
                runOnUiThread {
                    if (!activityDestroyed && !isDestroyed) {
                        webView.evaluateJavascript(
                            "window.__takhfifOnAlertStatus && window.__takhfifOnAlertStatus($quoted)",
                            null
                        )
                    }
                }
            }
        }

        @JavascriptInterface
        fun showDigestNotification(payloadJson: String) {
            try {
                DiscountAlertReceiver.showDigestNotification(applicationContext, JSONObject(payloadJson))
            } catch (_: Throwable) {
                // ignore invalid payload
            }
        }

        @JavascriptInterface
        fun consumePendingAlert(): String? {
            val raw = pendingAlertPayload
            pendingAlertPayload = null
            return raw
        }

        @JavascriptInterface
        fun updateWidgetDeals(dealsJson: String) {
            DiscountAlertReceiver.updateWidgetDealsJson(applicationContext, dealsJson)
        }

        @JavascriptInterface
        fun getInstalledStoreApps(): String {
            val stores = listOf(
                "digikala" to listOf("com.digikala", "com.digikala.diagon", "com.digikala.app", "ir.digikala"),
                "jet" to listOf("com.digikala.firebolt", "com.digikala.jet", "ir.digikala.jet", "ir.digikalajet.app"),
                "okala" to listOf("com.okala", "com.okala.app", "ir.okala.app", "ir.okala.android"),
                "snapp" to listOf("express.snapp.app", "com.snappmarket", "ir.snappmarket", "com.snapp.market"),
                "snappfood" to listOf("com.zoodfood.android", "ir.snappfood"),
                "basalam" to listOf("com.basalam.app"),
            )
            val result = JSONObject()
            for ((key, pkgs) in stores) {
                var foundPkg = ""
                for (pkg in pkgs) {
                    val ok = try {
                        packageManager.getPackageInfo(pkg, 0)
                        true
                    } catch (_: Throwable) {
                        false
                    }
                    if (ok) {
                        foundPkg = pkg
                        break
                    }
                }
                result.put(
                    key,
                    JSONObject()
                        .put("installed", foundPkg.isNotEmpty())
                        .put("package", foundPkg)
                )
            }
            return result.toString()
        }

        @JavascriptInterface
        fun downloadAndInstallApk(callbackId: String, url: String) {
            ioExecutor.execute {
                try {
                    val target = url.trim()
                    val allowed = target.startsWith("https://github.com/aminsg/takhfifyab/") ||
                        target.startsWith("https://api.github.com/repos/aminsg/takhfifyab/")
                    if (!allowed) throw SecurityException("نشانی دانلود نامعتبر است")

                    val baseDir = getExternalFilesDir(null) ?: cacheDir
                    val dir = File(baseDir, "apk").apply { mkdirs() }
                    dir.listFiles()?.forEach { it.delete() }
                    val rawName = target.substringBefore('?').substringAfterLast('/')
                    val fileName = if (rawName.endsWith(".apk", ignoreCase = true)) rawName else "TakhfifYab-update.apk"
                    val safeName = fileName.replace(Regex("[^A-Za-z0-9._-]"), "_")
                    val outFile = File(dir, safeName)

                    val request = Request.Builder()
                        .url(target)
                        .header("User-Agent", "takhfif-yab/3.6")
                        .build()
                    httpClient.newCall(request).execute().use { resp ->
                        if (!resp.isSuccessful) throw IOException("پاسخ نامعتبر از سرور (HTTP ${resp.code})")
                        val body = resp.body ?: throw IOException("پاسخ خالی از سرور")
                        if (body.contentLength() > 150L * 1024 * 1024) {
                            throw IOException("حجم فایل نسخه جدید بیش از حد مجاز است")
                        }
                        body.byteStream().use { input ->
                            outFile.outputStream().use { output -> input.copyTo(output) }
                        }
                    }
                    if (outFile.length() < 1024L) throw IOException("فایل دانلودشده خالی است")

                    runOnUiThread {
                        val result = JSONObject()
                        try {
                            result.put("install", openApkInstaller(outFile))
                            result.put("ok", true)
                        } catch (err: Throwable) {
                            result.put("ok", false)
                            result.put("error", err.message ?: "باز کردن نصب‌کننده ناموفق بود")
                        }
                        result.put("size", outFile.length())
                        resolveApkCallback(callbackId, result)
                    }
                } catch (err: Throwable) {
                    val result = JSONObject()
                    result.put("ok", false)
                    result.put("error", err.message ?: "دانلود نسخه جدید ناموفق بود")
                    resolveApkCallback(callbackId, result)
                }
            }
        }

        @JavascriptInterface
        fun saveBackupFile(fileName: String, content: String) {
            runOnUiThread {
                try {
                    pendingBackupContent = content
                    val safeName = fileName.replace(Regex("[^A-Za-z0-9._-]"), "_").ifBlank { "takhfif-yab-backup.json" }
                    val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "application/json"
                        putExtra(Intent.EXTRA_TITLE, safeName)
                    }
                    saveBackupLauncher.launch(intent)
                } catch (_: Throwable) {
                    pendingBackupContent = null
                    shareText("پشتیبان تخفیف‌یاب", content)
                }
            }
        }

        @JavascriptInterface
        fun shareText(title: String, text: String) {
            runOnUiThread {
                val intent = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(Intent.EXTRA_SUBJECT, title)
                    putExtra(Intent.EXTRA_TEXT, text)
                }
                startActivity(Intent.createChooser(intent, title))
            }
        }

        @JavascriptInterface
        fun setThemeColor(hex: String, isDark: Boolean) {
            runOnUiThread {
                try {
                    val color = Color.parseColor(hex)
                    rootContainer.setBackgroundColor(color)
                    window.statusBarColor = color
                    window.navigationBarColor = if (isDark) Color.parseColor("#141b29") else Color.parseColor("#ffffff")
                    val controller = WindowCompat.getInsetsController(window, window.decorView)
                    controller.isAppearanceLightStatusBars = !isDark
                    controller.isAppearanceLightNavigationBars = !isDark
                } catch (_: Throwable) {
                    /* ignore invalid color */
                }
            }
        }

        @JavascriptInterface
        fun httpRequest(callbackId: String, configJson: String) {
            ioExecutor.execute {
                val result = JSONObject()
                try {
                    val cfg = JSONObject(configJson)
                    val url = cfg.getString("url")
                    if (!url.startsWith("https://")) {
                        throw SecurityException("Only HTTPS requests are permitted")
                    }
                    val method = cfg.optString("method", "GET").uppercase()
                    val redirectMode = cfg.optString("redirect", "follow").lowercase()
                    val bodyStr = if (cfg.has("body") && !cfg.isNull("body")) cfg.getString("body") else null
                    val headersObj = cfg.optJSONObject("headers")
                    val builder = Request.Builder().url(url)
                    var rawContentType: String? = null

                    if (headersObj != null) {
                        val keys = headersObj.keys()
                        while (keys.hasNext()) {
                            val k = keys.next()
                            val v = headersObj.optString(k, "").trim()
                            if (v.isEmpty()) continue
                            if (k.equals("Content-Type", ignoreCase = true)) {
                                rawContentType = v
                            } else {
                                builder.header(k, v)
                            }
                        }
                    }

                    val isBodyMethod = method == "POST" || method == "PUT" || method == "PATCH"
                    val reqBody = if (isBodyMethod) {
                        val effectiveType = rawContentType ?: "application/json"
                        // Use ByteArray.toRequestBody so OkHttp does NOT append `; charset=utf-8`
                        // (Okala's /v1/accounts/tokens rejects `application/x-www-form-urlencoded; charset=utf-8` with HTTP 415)
                        val mediaType = effectiveType.toMediaTypeOrNull()
                        builder.header("Content-Type", effectiveType)
                        (bodyStr ?: "").toByteArray(Charsets.UTF_8).toRequestBody(mediaType)
                    } else null
                    builder.method(method, reqBody)

                    val client = if (redirectMode == "manual") noRedirectClient else httpClient
                    client.newCall(builder.build()).execute().use { resp ->
                        val respHeaders = JSONObject()
                        for (name in resp.headers.names()) {
                            val joined = resp.headers.values(name).joinToString(", ")
                            respHeaders.put(name.lowercase(), joined)
                        }
                        val setCookies = JSONArray()
                        for (sc in resp.headers.values("Set-Cookie")) {
                            setCookies.put(sc)
                        }
                        result.put("ok", resp.isSuccessful)
                        result.put("status", resp.code)
                        result.put("text", resp.body?.string() ?: "")
                        result.put("headers", respHeaders)
                        result.put("setCookies", setCookies)
                    }
                } catch (err: Throwable) {
                    result.put("ok", false)
                    result.put("status", 0)
                    result.put("error", err.message ?: "Network error")
                }

                val payload = JSONObject.quote(result.toString())
                val cbId = JSONObject.quote(callbackId)
                runOnUiThread {
                    if (!activityDestroyed && !isDestroyed) {
                        webView.evaluateJavascript(
                            "window.__takhfifResolveHttp && window.__takhfifResolveHttp($cbId, $payload)",
                            null
                        )
                    }
                }
            }
        }
    }
}
