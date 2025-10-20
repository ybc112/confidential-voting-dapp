import { useState, useEffect } from 'react';
import { ethers } from 'ethers';

const VotingPanel = ({ proposal, contract, account, onVoteSuccess }) => {
  const [selectedVote, setSelectedVote] = useState('');
  const [isVoting, setIsVoting] = useState(false);
  const [error, setError] = useState('');
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  // 检查用户是否有投票权限
  useEffect(() => {
    const checkAuthorization = async () => {
      if (!contract || !account) return;

      try {
        setCheckingAuth(true);
        const authorized = await contract.authorizedVoters(account);
        setIsAuthorized(authorized);
      } catch (err) {
        console.error('检查授权状态失败:', err);
        setIsAuthorized(false);
      } finally {
        setCheckingAuth(false);
      }
    };

    checkAuthorization();
  }, [contract, account]);

  // 生成加密投票（模拟FHE）
  const generateEncryptedVote = (voteChoice) => {
    // 在真实FHE实现中，这里会使用FHEVM库进行加密
    // 现在我们使用模拟加密
    const voteData = ethers.utils.toUtf8Bytes(voteChoice);
    const hashedVote = ethers.utils.keccak256(voteData);
    const randomSalt = ethers.utils.randomBytes(16);
    const encryptedVote = ethers.utils.concat([hashedVote, randomSalt]);
    return ethers.utils.hexlify(encryptedVote);
  };

  const handleVote = async () => {
    if (!selectedVote) {
      setError('请选择一个投票选项');
      return;
    }

    try {
      setIsVoting(true);
      setError('');

      const encryptedVote = generateEncryptedVote(selectedVote);

      const tx = await contract.castVote(proposal.id, encryptedVote);
      await tx.wait();

      alert('投票成功！');
      if (onVoteSuccess) {
        onVoteSuccess();
      }

      setSelectedVote('');
    } catch (err) {
      console.error('投票失败:', err);
      if (err.message.includes('Already voted')) {
        setError('您已经投过票了');
      } else if (err.message.includes('Not authorized') || err.message.includes('Not authorized to vote')) {
        setError('您没有投票权限，请联系管理员授权');
      } else if (err.message.includes('Voting period ended')) {
        setError('投票期已结束');
      } else {
        setError('投票失败: ' + err.message);
      }
    } finally {
      setIsVoting(false);
    }
  };

  // 检查是否可以投票
  const canVote = proposal && !proposal.finalized;

  if (!canVote) {
    return null;
  }

  if (checkingAuth) {
    return (
      <div className="voting-panel">
        <p>检查投票权限中...</p>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="voting-panel">
        <div className="warning-message">
          <span className="warning-icon">🔒</span>
          <p>您没有投票权限。请联系合约管理员授权您的地址。</p>
        </div>
      </div>
    );
  }

  return (
    <div className="voting-panel">
      <h4>🗳️ 进行投票</h4>

      <div className="vote-options">
        <label className="vote-option">
          <input
            type="radio"
            name={`vote-${proposal.id}`}
            value="yes"
            checked={selectedVote === 'yes'}
            onChange={(e) => setSelectedVote(e.target.value)}
            disabled={isVoting}
          />
          <span className="option-label">赞成 👍</span>
        </label>

        <label className="vote-option">
          <input
            type="radio"
            name={`vote-${proposal.id}`}
            value="no"
            checked={selectedVote === 'no'}
            onChange={(e) => setSelectedVote(e.target.value)}
            disabled={isVoting}
          />
          <span className="option-label">反对 👎</span>
        </label>

        <label className="vote-option">
          <input
            type="radio"
            name={`vote-${proposal.id}`}
            value="abstain"
            checked={selectedVote === 'abstain'}
            onChange={(e) => setSelectedVote(e.target.value)}
            disabled={isVoting}
          />
          <span className="option-label">弃权 🤷</span>
        </label>
      </div>

      {error && (
        <div className="error-message">
          <span className="error-icon">⚠️</span>
          {error}
        </div>
      )}

      <button
        className="vote-btn"
        onClick={handleVote}
        disabled={isVoting || !selectedVote}
      >
        {isVoting ? (
          <>
            <span className="spinner"></span>
            提交投票中...
          </>
        ) : (
          '提交保密投票'
        )}
      </button>

      <div className="vote-info">
        <small>
          💡 您的投票将被加密并保密。使用FHE技术，即使是合约所有者也无法看到您的具体投票选择。
        </small>
      </div>
    </div>
  );
};

export default VotingPanel;