package com.nihanai.hybridcontrol;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Path;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.TextUtils;
import android.util.DisplayMetrics;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

/**
 * Native Android AccessibilityService for NIHAN AI.
 *
 * Copy into:
 *   android/app/src/main/java/com/nihanai/hybridcontrol/NihanAccessibilityService.java
 *
 * Provides device-wide navigation (Home, Back, Recents), scrolling, and
 * user-authorized clicking / text input strictly when enabled by the user in
 * Android Settings -> Accessibility -> Nihan AI Control.
 */
public class NihanAccessibilityService extends AccessibilityService {
    private static volatile NihanAccessibilityService instance = null;
    private static volatile String lastForegroundPackage = "";

    public static NihanAccessibilityService getInstance() {
        return instance;
    }

    public static String getLastForegroundPackage() {
        return lastForegroundPackage;
    }

    public static boolean isServiceEnabled(Context context) {
        if (context == null) return false;
        ComponentName expected = new ComponentName(context, NihanAccessibilityService.class);
        String enabledServices = Settings.Secure.getString(
                context.getContentResolver(),
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        );
        if (TextUtils.isEmpty(enabledServices)) return false;

        TextUtils.SimpleStringSplitter splitter = new TextUtils.SimpleStringSplitter(':');
        splitter.setString(enabledServices);
        while (splitter.hasNext()) {
            ComponentName enabled = ComponentName.unflattenFromString(splitter.next());
            if (enabled != null && enabled.equals(expected)) {
                return true;
            }
        }
        return false;
    }

    public static void openAccessibilitySettings(Context context) {
        Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        context.startActivity(intent);
    }

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        instance = this;
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event != null && event.getPackageName() != null) {
            lastForegroundPackage = event.getPackageName().toString();
        }
    }

    @Override
    public void onInterrupt() {
        // Required lifecycle hook
    }

    @Override
    public boolean onUnbind(Intent intent) {
        instance = null;
        return super.onUnbind(intent);
    }

    @Override
    public void onDestroy() {
        instance = null;
        super.onDestroy();
    }

    public boolean performHome() {
        return performGlobalAction(GLOBAL_ACTION_HOME);
    }

    public boolean performBack() {
        return performGlobalAction(GLOBAL_ACTION_BACK);
    }

    public boolean performRecents() {
        return performGlobalAction(GLOBAL_ACTION_RECENTS);
    }

    public boolean performNotifications() {
        return performGlobalAction(GLOBAL_ACTION_NOTIFICATIONS);
    }

    public boolean performScroll(String direction) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return false;
        DisplayMetrics metrics = new DisplayMetrics();
        WindowManager wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        if (wm != null && wm.getDefaultDisplay() != null) {
            wm.getDefaultDisplay().getRealMetrics(metrics);
        } else {
            metrics.widthPixels = 1080;
            metrics.heightPixels = 1920;
        }

        float cx = metrics.widthPixels * 0.5f;
        float cy = metrics.heightPixels * 0.5f;
        float dx = 0f;
        float dy = 0f;

        if ("down".equals(direction)) {
            dy = -metrics.heightPixels * 0.35f; // swipe up to scroll content down
        } else if ("up".equals(direction)) {
            dy = metrics.heightPixels * 0.35f;
        } else if ("right".equals(direction)) {
            dx = -metrics.widthPixels * 0.35f;
        } else if ("left".equals(direction)) {
            dx = metrics.widthPixels * 0.35f;
        } else {
            return false;
        }

        Path path = new Path();
        path.moveTo(cx, cy);
        path.lineTo(cx + dx, cy + dy);

        GestureDescription.StrokeDescription stroke =
                new GestureDescription.StrokeDescription(path, 0, 220);
        GestureDescription gesture = new GestureDescription.Builder()
                .addStroke(stroke)
                .build();
        return dispatchGesture(gesture, null, null);
    }

    public boolean performAuthorizedTap(float normX, float normY) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return false;
        DisplayMetrics metrics = new DisplayMetrics();
        WindowManager wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        if (wm != null && wm.getDefaultDisplay() != null) {
            wm.getDefaultDisplay().getRealMetrics(metrics);
        } else {
            metrics.widthPixels = 1080;
            metrics.heightPixels = 1920;
        }

        float clampedX = Math.max(2f, Math.min(metrics.widthPixels - 2f, normX * metrics.widthPixels));
        float clampedY = Math.max(2f, Math.min(metrics.heightPixels - 2f, normY * metrics.heightPixels));

        Path path = new Path();
        path.moveTo(clampedX, clampedY);

        GestureDescription.StrokeDescription stroke =
                new GestureDescription.StrokeDescription(path, 0, 60);
        GestureDescription gesture = new GestureDescription.Builder()
                .addStroke(stroke)
                .build();
        return dispatchGesture(gesture, null, null);
    }

    public boolean performAuthorizedTextInput(String text) {
        if (text == null) return false;
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return false;

        AccessibilityNodeInfo target = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
        if (target == null) {
            target = findFirstEditableNode(root);
        }
        if (target == null || !target.isEditable()) {
            return false;
        }

        Bundle args = new Bundle();
        args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text);
        return target.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
    }

    private AccessibilityNodeInfo findFirstEditableNode(AccessibilityNodeInfo node) {
        if (node == null) return null;
        if (node.isEditable() && node.isFocusable()) return node;
        for (int i = 0; i < node.getChildCount(); i++) {
            AccessibilityNodeInfo found = findFirstEditableNode(node.getChild(i));
            if (found != null) return found;
        }
        return null;
    }
}
