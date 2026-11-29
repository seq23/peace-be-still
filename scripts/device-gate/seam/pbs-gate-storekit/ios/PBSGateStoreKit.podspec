# THE DEVICE GATE's StoreKit module (scripts/device-gate/seam/README.md). Copied into app/modules/ by
# .github/workflows/device-gate.yml for the GATE build only; never in a store build. It links Apple's StoreKitTest
# (a developer framework of the Simulator SDK), which the workflow copies into the gate app's Frameworks folder.
Pod::Spec.new do |s|
  s.name           = 'PBSGateStoreKit'
  s.version        = '1.0.0'
  s.summary        = 'Device gate only: the app buys from Apple\'s local test store (a .storekit file)'
  s.author         = ''
  s.homepage       = 'https://peacebestillapp.com'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'StoreKit'
  s.weak_frameworks = 'StoreKitTest'
  s.source_files   = '**/*.swift'
  s.pod_target_xcconfig = { 'FRAMEWORK_SEARCH_PATHS' => '$(inherited) "$(PLATFORM_DIR)/Developer/Library/Frameworks"' }
  s.user_target_xcconfig = { 'FRAMEWORK_SEARCH_PATHS' => '$(inherited) "$(PLATFORM_DIR)/Developer/Library/Frameworks"' }
end
