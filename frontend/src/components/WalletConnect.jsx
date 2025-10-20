import { useState, useEffect } from 'react';
import { ethers } from 'ethers';

const WalletConnect = ({ onAccountChange }) => {
  const [account, setAccount] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState(null);

  // Check if MetaMask is installed
  const isMetaMaskInstalled = () => {
    return typeof window.ethereum !== 'undefined';
  };

  // Connect wallet
  const connectWallet = async () => {
    try {
      setIsConnecting(true);
      setError(null);

      if (!isMetaMaskInstalled()) {
        throw new Error('未检测到MetaMask。请安装MetaMask来使用此dApp。');
      }

      // Request account access
      const accounts = await window.ethereum.request({
        method: 'eth_requestAccounts'
      });

      if (accounts.length === 0) {
        throw new Error('未找到账户。请解锁您的MetaMask钱包。');
      }

      const selectedAccount = accounts[0];
      setAccount(selectedAccount);
      
      if (onAccountChange) {
        onAccountChange(selectedAccount);
      }

      console.log('Wallet connected:', selectedAccount);
    } catch (err) {
      console.error('Failed to connect wallet:', err);
      setError(err.message);
    } finally {
      setIsConnecting(false);
    }
  };

  // Disconnect wallet
  const disconnectWallet = () => {
    setAccount(null);
    setError(null);
    if (onAccountChange) {
      onAccountChange(null);
    }
    console.log('Wallet disconnected');
  };

  // Handle account changes
  const handleAccountsChanged = (accounts) => {
    if (accounts.length === 0) {
      disconnectWallet();
    } else if (accounts[0] !== account) {
      setAccount(accounts[0]);
      if (onAccountChange) {
        onAccountChange(accounts[0]);
      }
    }
  };

  // Setup event listeners
  useEffect(() => {
    if (window.ethereum) {
      window.ethereum.on('accountsChanged', handleAccountsChanged);
      
      return () => {
        window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
      };
    }
  }, [account]);

  // Check if already connected
  useEffect(() => {
    const checkConnection = async () => {
      if (isMetaMaskInstalled() && window.ethereum.selectedAddress) {
        try {
          const accounts = await window.ethereum.request({ 
            method: 'eth_accounts' 
          });
          if (accounts.length > 0) {
            setAccount(accounts[0]);
            if (onAccountChange) {
              onAccountChange(accounts[0]);
            }
          }
        } catch (err) {
          console.error('Failed to check wallet connection:', err);
        }
      }
    };

    checkConnection();
  }, []);

  // Format address for display
  const formatAddress = (address) => {
    if (!address) return '';
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  return (
    <div className="wallet-connect">
      {!account ? (
        <div className="connect-section">
          <button 
            onClick={connectWallet} 
            disabled={isConnecting}
            className="connect-btn"
          >
            {isConnecting ? (
              <>
                <span className="spinner"></span>
                连接中...
              </>
            ) : (
              <>
                <span className="wallet-icon">🔐</span>
                连接钱包
              </>
            )}
          </button>
          
          {!isMetaMaskInstalled() && (
            <div className="install-warning">
              <p>⚠️ 未检测到MetaMask</p>
              <a
                href="https://metamask.io/download/"
                target="_blank"
                rel="noopener noreferrer"
                className="install-link"
              >
                安装MetaMask
              </a>
            </div>
          )}
        </div>
      ) : (
        <div className="connected-section">
          <div className="account-info">
            <span className="account-icon">👤</span>
            <span className="account-address">{formatAddress(account)}</span>
            <span className="connected-badge">已连接</span>
          </div>
          <button onClick={disconnectWallet} className="disconnect-btn">
            断开连接
          </button>
        </div>
      )}
      
      {error && (
        <div className="error-message">
          <span className="error-icon">❌</span>
          {error}
        </div>
      )}
    </div>
  );
};

export default WalletConnect;