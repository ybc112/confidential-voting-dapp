import { useState } from 'react';
import WalletConnect from './components/WalletConnect';
import ContractInterface from './components/ContractInterface';
import './App.css';

function App() {
  const [account, setAccount] = useState(null);

  const handleAccountChange = (newAccount) => {
    setAccount(newAccount);
  };

  return (
    <div className="App">
      <header className="app-header">
        <div className="header-content">
          <div className="logo-section">
            <h1 className="app-title">
              <span className="logo-icon">🗳️</span>
              保密投票系统
            </h1>
            <p className="app-subtitle">
              基于全同态加密的隐私保护投票平台
            </p>
          </div>
          <WalletConnect onAccountChange={handleAccountChange} />
        </div>
      </header>

      <main className="app-main">
        <div className="hero-section">
          <div className="hero-content">
            <h2 className="hero-title">
              安全与私密的区块链投票
            </h2>
            <p className="hero-description">
              体验去中心化治理的未来，通过保密投票实现。
              我们的平台使用先进的加密技术确保投票隐私，
              同时保持透明性和可验证性。
            </p>
            
            <div className="features-grid">
              <div className="feature-card">
                <div className="feature-icon">🔐</div>
                <h3>保密投票</h3>
                <p>通过加密和FHE技术保护投票隐私</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon">⚖️</div>
                <h3>加权投票</h3>
                <p>支持自定义投票权重和时间锁的高级投票</p>
              </div>
              <div className="feature-card">
                <div className="feature-icon">✅</div>
                <h3>可验证结果</h3>
                <p>加密证明确保投票完整性和结果验证</p>
              </div>
            </div>
          </div>
        </div>

        <ContractInterface account={account} />
      </main>

      <footer className="app-footer">
        <div className="footer-content">
          <p>&copy; 2024 保密投票系统。基于 Hardhat、React 和 FHE 技术构建。</p>
          <div className="footer-links">
            <a href="#" target="_blank" rel="noopener noreferrer">文档</a>
            <a href="#" target="_blank" rel="noopener noreferrer">GitHub</a>
            <a href="#" target="_blank" rel="noopener noreferrer">支持</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;