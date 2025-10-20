import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import ConfidentialVotingABI from '../contracts/ConfidentialVoting.json';
import ConfidentialVotingAdvancedABI from '../contracts/ConfidentialVotingAdvanced.json';
import deploymentInfo from '../contracts/deployment-info.json';
import VotingPanel from './VotingPanel';
import CreateProposal from './CreateProposal';
import VoterManagement from './VoterManagement';

const ContractInterface = ({ account }) => {
  const [provider, setProvider] = useState(null);
  const [contracts, setContracts] = useState({});
  const [proposals, setProposals] = useState([]);
  const [advancedProposals, setAdvancedProposals] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isOwner, setIsOwner] = useState(false);
  const [ownerAddress, setOwnerAddress] = useState('');
  const [newProposal, setNewProposal] = useState({ title: '', description: '' });
  const [manageVoter, setManageVoter] = useState({ address: '' });
  const [finalizeInput, setFinalizeInput] = useState({ id: '', yes: '', no: '', abstain: '' });
  const [isAuthorizedVoter, setIsAuthorizedVoter] = useState(false);

  // Initialize provider and contracts
  useEffect(() => {
    const initContracts = async () => {
      if (!account) return;

      try {
        setLoading(true);
        setError(null);

        // Create provider
        const provider = new ethers.BrowserProvider(window.ethereum);
        setProvider(provider);

        // Get signer
        const signer = await provider.getSigner();

        // Initialize contracts
        const confidentialVoting = new ethers.Contract(
          deploymentInfo.contracts.ConfidentialVoting,
          ConfidentialVotingABI.abi,
          signer
        );

        const confidentialVotingAdvanced = new ethers.Contract(
          deploymentInfo.contracts.ConfidentialVotingAdvanced,
          ConfidentialVotingAdvancedABI.abi,
          signer
        );

        setContracts({
          basic: confidentialVoting,
          advanced: confidentialVotingAdvanced
        });

        // Check if user is authorized voter
        const isAuthorized = await confidentialVoting.authorizedVoters(account);
        setIsAuthorizedVoter(isAuthorized);

        // Check if user is owner
        const owner = await confidentialVoting.owner();
        setIsOwner(owner.toLowerCase() === account.toLowerCase());

        // Load proposals
        await loadProposals(confidentialVoting, confidentialVotingAdvanced);

        // Detect owner
        try {
          const ownerAddr = await confidentialVoting.owner();
          setOwnerAddress(ownerAddr);
          setIsOwner(ownerAddr.toLowerCase() === account.toLowerCase());
        } catch (e) {
          console.warn('Failed to read owner:', e);
          setIsOwner(false);
        }

      } catch (err) {
        console.error('Failed to initialize contracts:', err);
        setError('Failed to initialize contracts: ' + err.message);
      } finally {
        setLoading(false);
      }
    };

    initContracts();
  }, [account]);

  // Load proposals from contracts
  const loadProposals = async (basicContract, advancedContract) => {
    try {
      // Load basic proposals
      const basicProposalCount = Number(await basicContract.getProposalCount());
      const basicProposalsData = [];

      for (let i = 1; i <= basicProposalCount; i++) {
        try {
          const proposal = await basicContract.getProposal(i);
          let voteResults = null;
          if (proposal.finalized) {
            voteResults = await basicContract.getVoteResults(i);
          }
          
          basicProposalsData.push({
            id: i,
            title: proposal.title,
            description: proposal.description,
            deadline: new Date(Number(proposal.deadline) * 1000),
            finalized: proposal.finalized,
            results: voteResults,
            isAdvanced: false
          });
        } catch (err) {
          console.warn(`Failed to load basic proposal ${i}:`, err);
        }
      }

      setProposals(basicProposalsData);

      // Load advanced proposals
      const advancedProposalCount = Number(await advancedContract.advancedProposalCounter());
      const advancedProposalsData = [];

      for (let i = 1; i <= advancedProposalCount; i++) {
        try {
          const proposal = await advancedContract.advancedProposals(i);
          
          advancedProposalsData.push({
            id: i,
            title: proposal.title,
            description: proposal.description,
            deadline: new Date(Number(proposal.deadline) * 1000),
            executionDelay: Number(proposal.executionDelay),
            finalized: proposal.finalized,
            executed: proposal.executed,
            totalVotingPower: Number(proposal.totalVotingPower),
            isAdvanced: true
          });
        } catch (err) {
          console.warn(`Failed to load advanced proposal ${i}:`, err);
        }
      }

      setAdvancedProposals(advancedProposalsData);

    } catch (err) {
      console.error('Failed to load proposals:', err);
      setError('Failed to load proposals: ' + err.message);
    }
  };

  // Cast vote on basic proposal
  const castBasicVote = async (proposalId, encryptedVote) => {
    try {
      setLoading(true);
      setError(null);

      const tx = await contracts.basic.castVote(proposalId, encryptedVote);
      await tx.wait();
      
      // Reload proposals
      await loadProposals(contracts.basic, contracts.advanced);
      
      return true;
    } catch (err) {
      console.error('Failed to cast vote:', err);
      setError('Failed to cast vote: ' + err.message);
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Format address
  // Admin actions (only for owner)
  const createBasicProposal = async () => {
    try {
      setLoading(true);
      setError(null);
      const { title, description } = newProposal;
      if (!title || !description) {
        setError('请填写提案标题与描述');
        return;
      }
      const tx = await contracts.basic.createProposal(title, description);
      await tx.wait();
      setNewProposal({ title: '', description: '' });
      await loadProposals(contracts.basic, contracts.advanced);
    } catch (err) {
      console.error('创建提案失败:', err);
      setError(err.message || '创建提案失败');
    } finally {
      setLoading(false);
    }
  };

  const authorizeBasicVoter = async () => {
    try {
      setLoading(true);
      setError(null);
      const addr = manageVoter.address.trim();
      if (!addr) {
        setError('请填写需要授权的地址');
        return;
      }
      const tx = await contracts.basic.authorizeVoter(addr);
      await tx.wait();
    } catch (err) {
      console.error('授权投票者失败:', err);
      setError(err.message || '授权失败');
    } finally {
      setLoading(false);
    }
  };

  const revokeBasicVoter = async () => {
    try {
      setLoading(true);
      setError(null);
      const addr = manageVoter.address.trim();
      if (!addr) {
        setError('请填写需要撤销的地址');
        return;
      }
      const tx = await contracts.basic.revokeVoter(addr);
      await tx.wait();
    } catch (err) {
      console.error('撤销投票者失败:', err);
      setError(err.message || '撤销失败');
    } finally {
      setLoading(false);
    }
  };

  const finalizeBasicProposal = async () => {
    try {
      setLoading(true);
      setError(null);
      const id = Number(finalizeInput.id);
      const yes = Number(finalizeInput.yes);
      const no = Number(finalizeInput.no);
      const abstain = Number(finalizeInput.abstain);
      if (!id || yes < 0 || no < 0 || abstain < 0) {
        setError('请填写有效的提案ID和票数');
        return;
      }
      const tx = await contracts.basic.finalizeProposal(id, yes, no, abstain);
      await tx.wait();
      setFinalizeInput({ id: '', yes: '', no: '', abstain: '' });
      await loadProposals(contracts.basic, contracts.advanced);
    } catch (err) {
      console.error('结束提案失败:', err);
      setError(err.message || '结束提案失败');
    } finally {
      setLoading(false);
    }
  };

  const formatAddress = (address) => {
    if (!address) return '';
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  // Format date
  const formatDate = (date) => {
    return date.toLocaleString();
  };

  if (!account) {
    return (
      <div className="contract-interface">
        <div className="connect-prompt">
          <h3>🔐 连接您的钱包</h3>
          <p>请连接您的MetaMask钱包以与保密投票合约进行交互。</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="contract-interface">
        <div className="loading">
          <div className="spinner"></div>
          <p>正在加载合约和提案...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="contract-interface">
      <div className="interface-header">
        <h2>🗳️ 保密投票接口</h2>
        <div className="account-info">
          <span className="account-label">已连接：</span>
          <span className="account-address">{formatAddress(account)}</span>
          {isOwner && (
            <span className="owner-badge">👑 管理员</span>
          )}
          {isAuthorizedVoter ? (
            <span className="voter-badge">✅ 已授权投票</span>
          ) : (
            <span className="voter-badge-warning">⚠️ 未授权投票</span>
          )}
        </div>
      </div>

      {error && (
        <div className="error-message">
          <span className="error-icon">❌</span>
          {error}
        </div>
      )}

      {!isAuthorizedVoter && !isOwner && (
        <div className="warning-message">
          <span className="warning-icon">⚠️</span>
          <strong>注意：</strong>您当前没有投票权限。请联系管理员授权您的地址才能参与投票。
        </div>
      )}

      {/* 管理面板 */}
      <div className="management-panels">
        <CreateProposal
          contract={contracts.basic}
          account={account}
          onProposalCreated={() => loadProposals(contracts.basic, contracts.advanced)}
        />
        <VoterManagement
          contract={contracts.basic}
          account={account}
        />
      </div>

      {isOwner && (
        <div className="proposals-section">
          <h3>👑 管理员面板</h3>
          <div className="proposal-card">
            <div className="proposal-header">
              <h4>创建新提案</h4>
              <span className="status-badge active">Owner</span>
            </div>
            <div className="proposal-details">
              <div className="detail-item">
                <span className="detail-label">标题</span>
                <input
                  type="text"
                  value={newProposal.title}
                  onChange={(e) => setNewProposal({ ...newProposal, title: e.target.value })}
                  placeholder="请输入提案标题"
                />
              </div>
              <div className="detail-item">
                <span className="detail-label">描述</span>
                <input
                  type="text"
                  value={newProposal.description}
                  onChange={(e) => setNewProposal({ ...newProposal, description: e.target.value })}
                  placeholder="请输入提案描述"
                />
              </div>
              <div className="vote-actions">
                <button onClick={createBasicProposal} className="finalize-btn">创建提案</button>
              </div>
            </div>
          </div>

          <div className="proposal-card">
            <div className="proposal-header">
              <h4>授权/撤销投票者（基础合约）</h4>
            </div>
            <div className="proposal-details">
              <div className="detail-item">
                <span className="detail-label">地址</span>
                <input
                  type="text"
                  value={manageVoter.address}
                  onChange={(e) => setManageVoter({ address: e.target.value })}
                  placeholder="0x..."
                />
              </div>
              <div className="vote-actions">
                <button onClick={authorizeBasicVoter} className="vote-btn">授权</button>
                <button onClick={revokeBasicVoter} className="finalize-btn">撤销</button>
              </div>
            </div>
          </div>

          <div className="proposal-card">
            <div className="proposal-header">
              <h4>结束提案（填写解密后的票数）</h4>
            </div>
            <div className="proposal-details">
              <div className="detail-item">
                <span className="detail-label">提案ID</span>
                <input
                  type="number"
                  value={finalizeInput.id}
                  onChange={(e) => setFinalizeInput({ ...finalizeInput, id: e.target.value })}
                  placeholder="例如：1"
                />
              </div>
              <div className="detail-item">
                <span className="detail-label">赞成</span>
                <input
                  type="number"
                  value={finalizeInput.yes}
                  onChange={(e) => setFinalizeInput({ ...finalizeInput, yes: e.target.value })}
                  placeholder="Yes"
                />
              </div>
              <div className="detail-item">
                <span className="detail-label">反对</span>
                <input
                  type="number"
                  value={finalizeInput.no}
                  onChange={(e) => setFinalizeInput({ ...finalizeInput, no: e.target.value })}
                  placeholder="No"
                />
              </div>
              <div className="detail-item">
                <span className="detail-label">弃权</span>
                <input
                  type="number"
                  value={finalizeInput.abstain}
                  onChange={(e) => setFinalizeInput({ ...finalizeInput, abstain: e.target.value })}
                  placeholder="Abstain"
                />
              </div>
              <div className="vote-actions">
                <button onClick={finalizeBasicProposal} className="finalize-btn">结束提案</button>
              </div>
              <div className="detail-item">
                <span className="detail-label">所有者</span>
                <span className="detail-value">{formatAddress(ownerAddress)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="proposals-section">
        <h3>📋 基础提案</h3>
        {proposals.length === 0 ? (
          <p className="no-proposals">暂无基础提案。</p>
        ) : (
          <div className="proposals-grid">
            {proposals.map((proposal) => (
              <div key={`basic-${proposal.id}`} className="proposal-card">
                <div className="proposal-header">
                  <h4>{proposal.title}</h4>
                  <span className={`status-badge ${proposal.finalized ? 'finalized' : 'active'}`}>
                    {proposal.finalized ? '已结束' : '进行中'}
                  </span>
                </div>
                <p className="proposal-description">{proposal.description}</p>
                <div className="proposal-details">
                  <div className="detail-item">
                    <span className="detail-label">截止时间：</span>
                    <span className="detail-value">{formatDate(proposal.deadline)}</span>
                  </div>
                  {proposal.finalized && (
                    <div className="vote-results">
                      <h5>投票结果：</h5>
                      <div className="result-item">
                        <span>赞成：</span>
                        <span>{proposal.results.yesVotes.toString()}</span>
                      </div>
                      <div className="result-item">
                        <span>反对：</span>
                        <span>{proposal.results.noVotes.toString()}</span>
                      </div>
                      <div className="result-item">
                        <span>弃权：</span>
                        <span>{proposal.results.abstainVotes.toString()}</span>
                      </div>
                      <div className="result-item passed">
                        <span>是否通过：</span>
                        <span>{proposal.results.passed ? '是' : '否'}</span>
                      </div>
                    </div>
                  )}
                  {!proposal.finalized && (
                    <VotingPanel
                      proposal={proposal}
                      contract={contracts.basic}
                      account={account}
                      onVoteSuccess={() => loadProposals(contracts.basic, contracts.advanced)}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="proposals-section">
        <h3>⚡ 高级提案（加权投票）</h3>
        {advancedProposals.length === 0 ? (
          <p className="no-proposals">暂无高级提案。</p>
        ) : (
          <div className="proposals-grid">
            {advancedProposals.map((proposal) => (
              <div key={`advanced-${proposal.id}`} className="proposal-card advanced">
                <div className="proposal-header">
                  <h4>{proposal.title}</h4>
                  <span className={`status-badge ${proposal.finalized ? 'finalized' : 'active'}`}>
                    {proposal.finalized ? '已结束' : '进行中'}
                  </span>
                  {proposal.executed && (
                    <span className="status-badge executed">已执行</span>
                  )}
                </div>
                <p className="proposal-description">{proposal.description}</p>
                <div className="proposal-details">
                  <div className="detail-item">
                    <span className="detail-label">截止时间：</span>
                    <span className="detail-value">{formatDate(proposal.deadline)}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">执行延迟：</span>
                    <span className="detail-value">{proposal.executionDelay} 秒</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">总投票权重：</span>
                    <span className="detail-value">{proposal.totalVotingPower}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ContractInterface;