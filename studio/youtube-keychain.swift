import Foundation
import Security

// Only the native helper sees Keychain values. Inputs come over a pipe,
// never process arguments; no key material goes to diagnostics.
let service = "local.magicclasskit.youtube"
#if KIT_TEST
let account = ProcessInfo.processInfo.environment["KIT_TEST_ACCOUNT"] ?? ""
guard account.hasPrefix("test-") else { exit(1) }
#else
let account = "YouTube Data API v3"
#endif
let item: [String: Any] = [
    kSecClass as String: kSecClassGenericPassword,
    kSecAttrService as String: service,
    kSecAttrAccount as String: account,
    kSecUseAuthenticationUI as String: kSecUseAuthenticationUIFail
]
guard CommandLine.arguments.count == 2 else { exit(1) }
var status: OSStatus
switch CommandLine.arguments[1] {
case "read":
    var query = item
    query[kSecReturnData as String] = true
    query[kSecMatchLimit as String] = kSecMatchLimitOne
    var value: CFTypeRef?
    status = SecItemCopyMatching(query as CFDictionary, &value)
    if status == errSecSuccess {
        guard let data = value as? Data else { exit(1) }
        FileHandle.standardOutput.write(data)
    }
case "save":
    let data = FileHandle.standardInput.readData(ofLength: 201)
    guard (10...200).contains(data.count) else { exit(1) }
    let update = [kSecValueData as String: data]
    status = SecItemUpdate(item as CFDictionary, update as CFDictionary)
    if status == errSecItemNotFound {
        var add = item
        add.removeValue(forKey: kSecUseAuthenticationUI as String)
        add[kSecValueData as String] = data
        status = SecItemAdd(add as CFDictionary, nil)
    }
case "remove":
    status = SecItemDelete(item as CFDictionary)
default:
    exit(1)
}
if status == errSecItemNotFound { exit(3) }
if status != errSecSuccess { exit(1) }
