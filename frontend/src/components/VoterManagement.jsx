import { useState, useEffect } from 'react';
import { ethers } from 'ethers';

const VoterManagement = ({ contract, account }) => {
  const [voterAddress, setVoterAddress] = useState('');
  const [isAuthorizing, setIsAuthorizing] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isOwner, setIsOwner] = useState(false);
  const [authorizedVoters, setAuthorizedVoters] = useState([]);

  // 检查是否是合约所有者
  const checkIsOwner = async () => {
    try {
      const owner = await contract.owner();
      setIsOwner(owner.toLowerCase() === account.toLowerCase());
    } catch (err) {
      console.error('检查所有者失败:', err);
    }
  };

  // 检查地址是否已授权
  const checkVoterAuthorization = async (address) => {
    try {
      const isAuthorized = await contract.authorizedVoters(address);
      return isAuthorized;
    } catch (err) {
      console.error('检查授权状态失败:', err);
      return false;
    }
  };

  useEffect(() => {
    if (contract && account) {
      checkIsOwner();
    }
  }, [contract, account]);

  const handleAuthorizeVoter = async () => {
    if (!voterAddress || !ethers.utils.isAddress(voterAddress)) {
      setError('请输入有效的以太坊地址');
      return;
    }

    try {
      setIsAuthorizing(true);
      setError('');
      setSuccess('');

      // 检查是否已经授权
      const isAlreadyAuthorized = await checkVoterAuthorization(voterAddress);
      if (isAlreadyAuthorized) {
        setError('该地址已经被授权');
        return;
      }

      const tx = await contract.authorizeVoter(voterAddress);
      await tx.wait();

      setSuccess(`成功授权投票者: ${voterAddress.slice(0, 6)}...${voterAddress.slice(-4)}`);
      setVoterAddress('');

    } catch (err) {
      console.error('授权失败:', err);
      setError('授权失败: ' + err.message);
    } finally {
      setIsAuthorizing(false);
    }
  };

  const handleRevokeVoter = async () => {
    if (!voterAddress || !ethers.utils.isAddress(voterAddress)) {
      setError('请输入有效的以太坊地址');
      return;
    }

    try {
      setIsRevoking(true);
      setError('');
      setSuccess('');

      // 检查是否已经授权
      const isAuthorized = await checkVoterAuthorization(voterAddress);
      if (!isAuthorized) {
        setError('该地址未被授权');
        return;
      }

      const tx = await contract.revokeVoter(voterAddress);
      await tx.wait();

      setSuccess(`成功撤销投票者: ${voterAddress.slice(0, 6)}...${voterAddress.slice(-4)}`);
      setVoterAddress('');

    } catch (err) {
      console.error('撤销失败:', err);
      if (err.message.includes('Cannot revoke owner')) {
        setError('不能撤销所有者的投票权');
      } else {
        setError('撤销失败: ' + err.message);
      }
    } finally {
      setIsRevoking(false);
    }
  };

  if (!isOwner) {
    return null; // 只有所有者可以管理投票者
  }

  return (
    <div className="voter-management-panel">
      <h3>👥 管理投票者权限</h3>

      <div className="management-form">
        <div className="form-group">
          <label htmlFor="voter-address">投票者地址</label>
          <input
            id="voter-address"
            type="text"
            value={voterAddress}
            onChange={(e) => setVoterAddress(e.target.value)}
            placeholder="0x..."
            disabled={isAuthorizing || isRevoking}
          />
        </div>

        <div className="button-group">
          <button
            className="authorize-btn"
            onClick={handleAuthorizeVoter}
            disabled={isAuthorizing || isRevoking || !voterAddress}
          >
            {isAuthorizing ? (
              <>
                <span className="spinner"></span>
                授权中...
              </>
            ) : (
              '授权投票者'
            )}
          </button>

          <button
            className="revoke-btn"
            onClick={handleRevokeVoter}
            disabled={isAuthorizing || isRevoking || !voterAddress}
          >
            {isRevoking ? (
              <>
                <span className="spinner"></span>
                撤销中...
              </>
            ) : (
              '撤销授权'
            )}
          </button>
        </div>

        {error && (
          <div className="error-message">
            <span className="error-icon">❌</span>
            {error}
          </div>
        )}

        {success && (
          <div className="success-message">
            <span className="success-icon">✅</span>
            {success}
          </div>
        )}

        <div className="info-section">
          <h4>📌 说明</h4>
          <ul>
            <li>只有被授权的地址才能参与投票</li>
            <li>合约所有者自动拥有投票权限</li>
            <li>所有者的投票权限无法被撤销</li>
            <li>每个地址只能授权一次</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default VoterManagement;