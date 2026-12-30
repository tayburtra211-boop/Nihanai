package com.nihanai.hybridcontrol;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Capacitor Bridge Plugin connecting NIHAN AI's WebView command engine to
 * NihanAccessibilityService on Android.
 *
 * Copy into:
 *   android/app/src/main/java/com/nihanai/hybridcontrol/NihanDeviceBridgePlugin.java
 */
@CapacitorPlugin(name = "NihanDeviceBridge")
public class NihanDeviceBridgePlugin extends Plugin {

    @PluginMethod
    public void getStatus(PluginCall call) {
        boolean serviceConnected = NihanAccessibilityService.getInstance() != null;
        boolean settingEnabled = NihanAccessibilityService.isServiceEnabled(getContext());
        boolean overlayGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.M
                || Settings.canDrawOverlays(getContext());

        JSArray caps = new JSArray();
        caps.put("home");
        caps.put("back");
        caps.put("recents");
        caps.put("notifications");
        caps.put("scroll");
        caps.put("click");
        caps.put("type_text");

        JSObject ret = new JSObject();
        ret.put("platform", "android");
        ret.put("available", true);
        ret.put("serviceEnabled", settingEnabled);
        ret.put("serviceConnected", serviceConnected);
        ret.put("overlayGranted", overlayGranted);
        ret.put("foregroundPackage", NihanAccessibilityService.getLastForegroundPackage());
        ret.put("capabilities", caps);
        call.resolve(ret);
    }

    @PluginMethod
    public void openAccessibilitySettings(PluginCall call) {
        NihanAccessibilityService.openAccessibilitySettings(getContext());
        call.resolve();
    }

    @PluginMethod
    public void openOverlaySettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Intent intent = new Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + getContext().getPackageName())
            );
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        }
        call.resolve();
    }

    @PluginMethod
    public void executeCommand(PluginCall call) {
        NihanAccessibilityService service = NihanAccessibilityService.getInstance();
        if (service == null) {
            call.reject("Android Accessibility Service is not enabled or connected. Open Accessibility Settings to enable Nihan AI Control.");
            return;
        }

        String action = call.getString("action", "");
        Boolean confirmed = call.getBoolean("confirmed", false);
        boolean ok = false;

        switch (action) {
            case "os_home":
                ok = service.performHome();
                break;
            case "os_back":
                ok = service.performBack();
                break;
            case "os_recents":
                ok = service.performRecents();
                break;
            case "os_notifications":
                ok = service.performNotifications();
                break;
            case "os_scroll": {
                String dir = call.getString("direction", "down");
                ok = service.performScroll(dir);
                break;
            }
            case "os_click": {
                if (!Boolean.TRUE.equals(confirmed)) {
                    call.reject("Sensitive action os_click requires explicit user confirmation.");
                    return;
                }
                double nx = call.getDouble("normX", 0.5);
                double ny = call.getDouble("normY", 0.5);
                ok = service.performAuthorizedTap((float) nx, (float) ny);
                break;
            }
            case "os_type_text": {
                if (!Boolean.TRUE.equals(confirmed)) {
                    call.reject("Sensitive action os_type_text requires explicit user confirmation.");
                    return;
                }
                String text = call.getString("text", "");
                if (text.length() > 500) {
                    call.reject("Text input exceeds 500 character safety limit.");
                    return;
                }
                ok = service.performAuthorizedTextInput(text);
                break;
            }
            default:
                call.reject("Unsupported Android Accessibility command: " + action);
                return;
        }

        JSObject res = new JSObject();
        res.put("ok", ok);
        res.put("action", action);
        res.put("foregroundPackage", NihanAccessibilityService.getLastForegroundPackage());
        call.resolve(res);
    }
}
