import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';

const WalletConnect = ({ account, setAccount, setSigner }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const connectWallet = async () => {
    try {
      setLoading(true);
      setError('');

      if (!window.ethereum) {
        setError('MetaMask not detected. Please install MetaMask to use this dApp.');
        return;
      }

      // Request account access
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      if (accounts.length === 0) {
        setError('No accounts found. Please unlock your MetaMask wallet.');
        return;
      }

      // Ensure we are on local Hardhat network (31337 or 1337)
      const ensureLocalNetwork = async () => {
        const tmpProvider = new ethers.BrowserProvider(window.ethereum);
        const net = await tmpProvider.getNetwork();
        const chainId = Number(net.chainId);

        const isLocal = chainId === 31337 || chainId === 1337;
        if (isLocal) return true;

        // Try switch to 31337 first (0x7A69)
        try {
          await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: '0x7A69' }]
          });
          return true;
        } catch (e1) {
          // If the chain is not added, add it
          if (e1?.code === 4902) {
            try {
              await window.ethereum.request({
                method: 'wallet_addEthereumChain',
                params: [{
                  chainId: '0x7A69',
                  chainName: 'Hardhat 31337',
                  nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
                  rpcUrls: ['http://127.0.0.1:8545'],
                }]
              });
              return true;
            } catch (e1add) { /* fallthrough */ }
          }
        }

        // Fallback: try 1337 (0x539)
        try {
          await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: '0x539' }]
          });
          return true;
        } catch (e2) {
          if (e2?.code === 4902) {
            try {
              await window.ethereum.request({
                method: 'wallet_addEthereumChain',
                params: [{
                  chainId: '0x539',
                  chainName: 'Localhost 1337',
                  nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
                  rpcUrls: ['http://127.0.0.1:8545'],
                }]
              });
              return true;
            } catch (e2add) { /* ignore */ }
          }
        }
        return false;
      };

      const switched = await ensureLocalNetwork();
      if (!switched) {
        setError('Please switch MetaMask to local network (localhost:8545 / chainId 31337 or 1337).');
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      setAccount(accounts[0]);
      setSigner(signer);

    } catch (err) {
      setError(err.message || 'Failed to connect wallet. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const disconnectWallet = () => {
    setAccount(null);
    setSigner(null);
    setError('');
  };

  useEffect(() => {
    const handleAccountsChanged = (accounts) => {
      if (accounts.length === 0) {
        disconnectWallet();
      } else if (accounts[0] !== account) {
        setAccount(accounts[0]);
      }
    };

    const handleChainChanged = () => {
      // Reload the page when chain changes
      window.location.reload();
    };

    if (window.ethereum) {
      window.ethereum.on('accountsChanged', handleAccountsChanged);
      window.ethereum.on('chainChanged', handleChainChanged);

      return () => {
        window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
        window.ethereum.removeListener('chainChanged', handleChainChanged);
      };
    }
  }, [account, setAccount, setSigner]);

  const formatAddress = (address) => {
    if (!address) return '';
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  if (!window.ethereum) {
    return (
      <div className="wallet-connect">
        <div className="install-warning">
          <p>⚠️ MetaMask Not Detected</p>
          <a
            href="https://metamask.io/download/"
            target="_blank"
            rel="noopener noreferrer"
            className="install-link"
          >
            Install MetaMask
          </a>
        </div>
      </div>
    );
  }

  if (account) {
    return (
      <div className="wallet-connect">
        <div className="connected-section">
          <div className="account-info">
            <span className="account-icon">👤</span>
            <span className="account-address">{formatAddress(account)}</span>
            <span className="connected-badge">Connected</span>
          </div>
          <button onClick={disconnectWallet} className="disconnect-btn">
            Disconnect
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="wallet-connect">
      <button
        onClick={connectWallet}
        disabled={loading}
        className="connect-btn"
      >
        {loading ? (
          <>
            <div className="spinner"></div>
            Connecting...
          </>
        ) : (
          <>
            <span className="wallet-icon">🦊</span>
            Connect MetaMask
          </>
        )}
      </button>
      {error && (
        <div className="error-message">
          <span className="error-icon">⚠️</span>
          {error}
        </div>
      )}
    </div>
  );
};

export default WalletConnect;