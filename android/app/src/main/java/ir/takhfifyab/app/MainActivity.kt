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
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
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
                PermissionRequest.RESOURCE_VIDEO_CAPTURE ->
                    ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                else -> false
            }
        }
        if (granted.isNotEmpty()) {
            req.grant(granted.toTypedArray())
        } else {
            req.deny()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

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

            override fun onPermissionRequest(request: PermissionRequest?) {
                // Allow only local microphone (voice search) or camera (barcode scanner)
                if (request == null || request.resources.isEmpty()) return
                val allowed = request.resources.filter {
                    it == PermissionRequest.RESOURCE_AUDIO_CAPTURE ||
                        it == PermissionRequest.RESOURCE_VIDEO_CAPTURE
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
                if (allowed.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE) &&
                    ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED
                ) {
                    needed.add(Manifest.permission.CAMERA)
                }
                if (needed.isEmpty()) {
                    request.grant(allowed.toTypedArray())
                } else {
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

    private fun openExternal(url: String) {
        if (!url.startsWith("https://") && !url.startsWith("http://") && !url.startsWith("mailto:")) return
        try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(intent)
        } catch (_: ActivityNotFoundException) {
            /* ignore */
        }
    }

    override fun onDestroy() {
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
                packageManager.getPackageInfo(packageName, 0).versionName ?: "2.6.0"
            } catch (_: Throwable) {
                "2.6.0"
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
                2060000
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
                    if (!isDestroyed) {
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
