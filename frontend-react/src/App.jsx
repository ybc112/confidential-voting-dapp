import React, { useState } from 'react';
import './App.css';
import WalletConnect from './components/WalletConnect';
import ContractInterface from './components/ContractInterface';

function App() {
  const [account, setAccount] = useState(null);
  const [signer, setSigner] = useState(null);

  return (
    <div className="App">
      <header className="app-header">
        <div className="header-content">
          <div className="logo-section">
            <h1 className="app-title">
              <span className="logo-icon">🔒</span>
              Confidential Voting System
            </h1>
            <p className="app-subtitle">Secure & Private Blockchain Voting</p>
          </div>
          <WalletConnect
            account={account}
            setAccount={setAccount}
            setSigner={setSigner}
          />
        </div>
      </header>

      <main className="app-main">
        {!account ? (
          <section className="hero-section">
            <div className="hero-content">
              <h2 className="hero-title">Welcome to Confidential Voting System</h2>
              <p className="hero-description">
                Experience the future of secure and private blockchain voting.
                Our decentralized application ensures complete confidentiality while maintaining
                transparency and immutability of the voting process.
              </p>
              <div className="features-grid">
                <div className="feature-card">
                  <div className="feature-icon">🔐</div>
                  <h3>Complete Privacy</h3>
                  <p>Your votes are encrypted and confidential throughout the entire process</p>
                </div>
                <div className="feature-card">
                  <div className="feature-icon">⚡</div>
                  <h3>Instant Results</h3>
                  <p>Get real-time voting results immediately after the voting period ends</p>
                </div>
                <div className="feature-card">
                  <div className="feature-icon">🛡️</div>
                  <h3>Tamper-Proof</h3>
                  <p>Blockchain technology ensures votes cannot be altered or manipulated</p>
                </div>
                <div className="feature-card">
                  <div className="feature-icon">🌐</div>
                  <h3>Decentralized</h3>
                  <p>No single point of failure - power distributed across the network</p>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <div className="contract-interface">
            <ContractInterface account={account} signer={signer} />
          </div>
        )}
      </main>

      <footer className="app-footer">
        <div className="footer-content">
          <p>&copy; 2024 Confidential Voting System. Built with ❤️ on Ethereum.</p>
          <div className="footer-links">
            <a href="#about">About</a>
            <a href="#docs">Docs</a>
            <a href="#contact">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;