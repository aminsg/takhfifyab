# Keep Kotlin/WebView JavaScriptInterface intact
-keepattributes *Annotation*
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
