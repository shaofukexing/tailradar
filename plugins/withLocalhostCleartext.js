// Local config plugin: allow cleartext HTTP only to 127.0.0.1 so development
// builds can talk to a local API proxy (adb reverse). Production traffic is
// HTTPS-only; the base config keeps cleartext disabled everywhere else.
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins')
const fs = require('fs')
const path = require('path')

const XML = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">127.0.0.1</domain>
  </domain-config>
</network-security-config>
`

function withLocalhostCleartext(config) {
  config = withAndroidManifest(config, (cfg) => {
    const application = cfg.modResults.manifest.application[0]
    application.$['android:networkSecurityConfig'] = '@xml/network_security_config'
    return cfg
  })
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const xmlDir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res/xml')
      fs.mkdirSync(xmlDir, { recursive: true })
      fs.writeFileSync(path.join(xmlDir, 'network_security_config.xml'), XML)
      return cfg
    },
  ])
  return config
}

module.exports = withLocalhostCleartext
