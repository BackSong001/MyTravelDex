package expo.modules.inappupdate

import android.app.Activity
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Google Play 강제(IMMEDIATE) 인앱 업데이트 확인 및 실행 모듈
class InAppUpdateModule : Module() {
  companion object {
    private const val REQUEST_CODE = 44202
  }

  private var appUpdateManager: AppUpdateManager? = null

  private fun getManager(): AppUpdateManager? {
    val context = appContext.reactContext ?: appContext.currentActivity?.applicationContext ?: return null
    return appUpdateManager ?: AppUpdateManagerFactory.create(context.applicationContext).also {
      appUpdateManager = it
    }
  }

  override fun definition() = ModuleDefinition {
    Name("InAppUpdate")

    Events("onImmediateUpdateCancelled")

    OnActivityResult { _, payload ->
      if (payload.requestCode == REQUEST_CODE && payload.resultCode != Activity.RESULT_OK) {
        sendEvent("onImmediateUpdateCancelled", mapOf("resultCode" to payload.resultCode))
      }
    }

    AsyncFunction("checkAndStartImmediateUpdate") { promise: Promise ->
      val activity = appContext.currentActivity
      val manager = getManager()
      if (activity == null || manager == null) {
        promise.resolve(mapOf("status" to "no_activity"))
        return@AsyncFunction
      }
      manager.appUpdateInfo
        .addOnSuccessListener { info ->
          if (info.installStatus() == InstallStatus.DOWNLOADED) {
            manager.completeUpdate()
            promise.resolve(
              mapOf(
                "status" to "update_required",
                "availableVersionCode" to info.availableVersionCode()
              )
            )
            return@addOnSuccessListener
          }

          val availability = info.updateAvailability()
          val inProgress = availability == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS
          val available = availability == UpdateAvailability.UPDATE_AVAILABLE

          if (!available && !inProgress) {
            promise.resolve(mapOf("status" to "up_to_date"))
            return@addOnSuccessListener
          }

          if (!info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE) && !inProgress) {
            // 업데이트는 존재하지만 IMMEDIATE 플로우를 바로 열 수 없는 경우에도 앱 진입을 차단하고 Play 스토어로 유도한다.
            promise.resolve(
              mapOf(
                "status" to "update_required",
                "availableVersionCode" to info.availableVersionCode()
              )
            )
            return@addOnSuccessListener
          }

          try {
            val started = manager.startUpdateFlowForResult(
              info,
              activity,
              AppUpdateOptions.defaultOptions(AppUpdateType.IMMEDIATE),
              REQUEST_CODE
            )
            promise.resolve(
              mapOf(
                "status" to if (started) "update_required" else "not_started",
                "availableVersionCode" to info.availableVersionCode()
              )
            )
          } catch (e: Exception) {
            promise.resolve(
              mapOf(
                "status" to "update_required",
                "availableVersionCode" to info.availableVersionCode(),
                "message" to (e.message ?: "start_failed")
              )
            )
          }
        }
        .addOnFailureListener { e ->
          // Play 스토어 미설치·사이드로드 테스트 빌드·오프라인 등에서는 앱을 잠그지 않고 조용히 통과한다.
          promise.resolve(mapOf("status" to "unavailable", "message" to (e.message ?: "query_failed")))
        }
    }
  }
}
