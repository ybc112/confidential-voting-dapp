// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title MockTFHE
 * @dev Mock implementation of TFHE library for local testing
 * @notice This is a simplified version for development. In production, use real fhevm library
 * 
 * IMPORTANT: This mock library is for LOCAL TESTING ONLY!
 * For production deployment on Zama network:
 * 1. Replace `import "./mocks/MockTFHE.sol"` with `import "fhevm/lib/TFHE.sol"`
 * 2. Use fhevmjs library on frontend for encryption
 * 3. Use Gateway for decryption
 */

// Mock encrypted types (stored as plaintext for testing)
type ebool is uint256;
type euint8 is uint256;
type euint16 is uint256;
type euint32 is uint256;
type euint64 is uint256;
type euint128 is uint256;
type euint256 is uint256;
type eaddress is uint256;
type einput is bytes32;

library TFHE {
    // Convert plaintext to encrypted uint8
    function asEuint8(uint8 value) internal pure returns (euint8) {
        return euint8.wrap(uint256(value));
    }
    
    function asEuint8(einput value, bytes memory /*proof*/) internal pure returns (euint8) {
        // In mock, just convert bytes32 to uint8
        uint256 unwrapped = uint256(einput.unwrap(value));
        return euint8.wrap(unwrapped & 0xFF);
    }
    
    // Convert plaintext to encrypted uint32
    function asEuint32(uint32 value) internal pure returns (euint32) {
        return euint32.wrap(uint256(value));
    }
    
    // Convert plaintext to encrypted bool
    function asEbool(bool value) internal pure returns (ebool) {
        return ebool.wrap(value ? 1 : 0);
    }
    
    // Equality comparison
    function eq(euint8 a, euint8 b) internal pure returns (ebool) {
        return ebool.wrap(euint8.unwrap(a) == euint8.unwrap(b) ? 1 : 0);
    }
    
    // Not equal comparison
    function ne(euint8 a, euint8 b) internal pure returns (ebool) {
        return ebool.wrap(euint8.unwrap(a) != euint8.unwrap(b) ? 1 : 0);
    }
    
    // Less than comparison
    function lt(euint32 a, euint32 b) internal pure returns (ebool) {
        return ebool.wrap(euint32.unwrap(a) < euint32.unwrap(b) ? 1 : 0);
    }
    
    // Greater than comparison
    function gt(euint32 a, euint32 b) internal pure returns (ebool) {
        return ebool.wrap(euint32.unwrap(a) > euint32.unwrap(b) ? 1 : 0);
    }
    
    // Addition for euint32
    function add(euint32 a, euint32 b) internal pure returns (euint32) {
        return euint32.wrap(euint32.unwrap(a) + euint32.unwrap(b));
    }
    
    // Subtraction for euint32
    function sub(euint32 a, euint32 b) internal pure returns (euint32) {
        return euint32.wrap(euint32.unwrap(a) - euint32.unwrap(b));
    }
    
    // Multiplication for euint32
    function mul(euint32 a, euint32 b) internal pure returns (euint32) {
        return euint32.wrap(euint32.unwrap(a) * euint32.unwrap(b));
    }
    
    // Select (ternary operator): if condition then a else b
    function select(ebool condition, euint32 a, euint32 b) internal pure returns (euint32) {
        return ebool.unwrap(condition) == 1 ? a : b;
    }
    
    function select(ebool condition, euint8 a, euint8 b) internal pure returns (euint8) {
        return ebool.unwrap(condition) == 1 ? a : b;
    }
    
    // ============ DECRYPT FUNCTIONS (MOCK ONLY) ============
    // NOTE: In real fhEVM, decryption is done via Gateway, not directly in contract
    // These functions are for LOCAL TESTING ONLY
    
    /**
     * @dev Decrypt euint32 (MOCK ONLY - for testing)
     * @notice In production, use Gateway for decryption
     */
    function decrypt(euint32 value) internal pure returns (uint32) {
        return uint32(euint32.unwrap(value));
    }
    
    /**
     * @dev Decrypt euint8 (MOCK ONLY - for testing)
     * @notice In production, use Gateway for decryption
     */
    function decrypt(euint8 value) internal pure returns (uint8) {
        return uint8(euint8.unwrap(value));
    }
    
    /**
     * @dev Decrypt ebool (MOCK ONLY - for testing)
     * @notice In production, use Gateway for decryption
     */
    function decrypt(ebool value) internal pure returns (bool) {
        return ebool.unwrap(value) == 1;
    }
    
    // Allow access to encrypted value (for testing)
    function allow(euint8 /*value*/, address /*account*/) internal pure {
        // Mock: do nothing
    }
    
    function allow(euint32 /*value*/, address /*account*/) internal pure {
        // Mock: do nothing
    }
    
    // Check if value is initialized
    function isInitialized(euint8 value) internal pure returns (bool) {
        return euint8.unwrap(value) != 0;
    }
    
    function isInitialized(euint32 value) internal pure returns (bool) {
        return euint32.unwrap(value) != 0;
    }
}

