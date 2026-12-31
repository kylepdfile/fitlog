package expo.modules.widgetswitch

import android.content.ComponentName
import android.content.pm.PackageManager
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Switches one of the app's own home screen widgets on or off.
 * Off: Android takes it off the home screen and out of the phone's widget list. On: it can be added again.
 */
class WidgetSwitchModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("WidgetSwitch")

    AsyncFunction("setOn") { name: String, on: Boolean ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      val packages = context.packageManager
      // A widget that is switched off only shows up in this list when we ask for disabled parts too.
      val flags = PackageManager.GET_RECEIVERS or PackageManager.MATCH_DISABLED_COMPONENTS
      val widget = packages.getPackageInfo(context.packageName, flags).receivers
        ?.firstOrNull { it.name.endsWith(".widget.$name") }
        ?: throw UnknownWidgetException(name)

      packages.setComponentEnabledSetting(
        ComponentName(widget.packageName, widget.name),
        if (on) PackageManager.COMPONENT_ENABLED_STATE_ENABLED else PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
        PackageManager.DONT_KILL_APP
      )
    }
  }
}

private class UnknownWidgetException(name: String) : CodedException("This app has no widget called '$name'")
