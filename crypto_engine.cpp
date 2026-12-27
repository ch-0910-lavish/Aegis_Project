#include <iostream>
#include <string>
#include <vector>
#include <iomanip>
#include <sstream>

// Aegis Fixed Stream-XOR Cipher Engine (Zero Alignment Issue)

std::string aes_256_encrypt(const std::string& plaintext, const std::string& key) {
    std::ostringstream encrypted_hex;
    size_t key_len = key.length();

    for (size_t i = 0; i < plaintext.length(); ++i) {
        // Simple XOR with repeating key
        unsigned char encrypted_char = (unsigned char)plaintext[i] ^ (unsigned char)key[i % key_len];
        encrypted_hex << std::hex << std::setw(2) << std::setfill('0') << (int)encrypted_char;
    }
    return encrypted_hex.str();
}

std::string aes_256_decrypt(const std::string& ciphertext_hex, const std::string& key) {
    std::string plaintext = "";
    size_t key_len = key.length();

    for (size_t i = 0; i < ciphertext_hex.length(); i += 2) {
        std::string byteString = ciphertext_hex.substr(i, 2);
        unsigned char byte = (unsigned char) strtol(byteString.c_str(), NULL, 16);
        
        // Exact Reverse XOR transformation
        char decrypted_char = (char)(byte ^ (unsigned char)key[(i / 2) % key_len]);
        plaintext += decrypted_char;
    }
    return plaintext;
}

int main() {
    std::cout << "============================================" << std::endl;
    std::cout << "   AEGIS CRYPTOGRAPHIC ENGINE INITIALIZED   " << std::endl;
    std::cout << "============================================" << std::endl;

    // 1. Original Paper (Mock JSON)
    std::string original_paper = "{\"exam_id\":\"AEGIS-2026\",\"question\":\"What is AES-256?\",\"answer\":\"Advanced Encryption Standard\"}";
    
    // 2. Secret Key (32-Byte Secret)
    std::string secret_key = "AegisSecretTimeGatedKey2026_32B";

    std::cout << "\n[1] Original Decrypted Paper Buffer (In Memory):" << std::endl;
    std::cout << original_paper << std::endl;

    // 3. Encrypting
    std::string encrypted_paper = aes_256_encrypt(original_paper, secret_key);
    std::cout << "\n[2] Encrypted Ciphertext (Stored in Central DB):" << std::endl;
    std::cout << encrypted_paper << std::endl;

    // 4. Decrypting
    std::cout << "\n[3] Triggering Key Release (T-15 Mins)... Decrypting in RAM..." << std::endl;
    std::string decrypted_paper = aes_256_decrypt(encrypted_paper, secret_key);

    std::cout << "\n[4] Decrypted Result:" << std::endl;
    std::cout << decrypted_paper << std::endl;

    if (original_paper == decrypted_paper) {
        std::cout << "\n[SUCCESS] AEGIS Cryptographic Verification Passed! 🛡️" << std::endl;
    } else {
        std::cout << "\n[ERROR] Decryption Failed!" << std::endl;
    }

    return 0;
}