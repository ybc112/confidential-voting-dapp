import { useState, useEffect } from 'react';

const CreateProposal = ({ contract, account, onProposalCreated }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isOwner, setIsOwner] = useState(false);

  // 检查是否是合约所有者
  const checkIsOwner = async () => {
    try {
      const owner = await contract.owner();
      setIsOwner(owner.toLowerCase() === account.toLowerCase());
    } catch (err) {
      console.error('检查所有者失败:', err);
    }
  };

  useEffect(() => {
    if (contract && account) {
      checkIsOwner();
    }
  }, [contract, account]);

  const handleCreateProposal = async (e) => {
    e.preventDefault();

    if (!title.trim() || !description.trim()) {
      setError('请填写提案标题和描述');
      return;
    }

    try {
      setIsCreating(true);
      setError('');
      setSuccess('');

      const tx = await contract.createProposal(title, description);
      const receipt = await tx.wait();

      // 从事件中获取提案ID
      const event = receipt.events?.find(e => e.event === 'ProposalCreated');
      const proposalId = event?.args?.proposalId?.toString();

      setSuccess(`提案创建成功！提案ID: ${proposalId}`);

      // 清空表单
      setTitle('');
      setDescription('');

      // 通知父组件
      if (onProposalCreated) {
        onProposalCreated();
      }
    } catch (err) {
      console.error('创建提案失败:', err);
      setError('创建提案失败: ' + err.message);
    } finally {
      setIsCreating(false);
    }
  };

  if (!isOwner) {
    return null; // 只有所有者可以创建提案
  }

  return (
    <div className="create-proposal-panel">
      <h3>📝 创建新提案</h3>

      <form onSubmit={handleCreateProposal} className="proposal-form">
        <div className="form-group">
          <label htmlFor="title">提案标题</label>
          <input
            id="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="输入提案标题..."
            disabled={isCreating}
            maxLength={100}
          />
        </div>

        <div className="form-group">
          <label htmlFor="description">提案描述</label>
          <textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="详细描述您的提案..."
            disabled={isCreating}
            rows={4}
            maxLength={500}
          />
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

        <button
          type="submit"
          className="create-btn"
          disabled={isCreating || !title.trim() || !description.trim()}
        >
          {isCreating ? (
            <>
              <span className="spinner"></span>
              创建中...
            </>
          ) : (
            '创建提案'
          )}
        </button>

        <div className="form-info">
          <small>
            ℹ️ 提案创建后将有7天的投票期。所有授权投票者都可以进行保密投票。
          </small>
        </div>
      </form>
    </div>
  );
};

export default CreateProposal;