import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import ConfidentialVoting from '../contracts/ConfidentialVoting.json';
import ConfidentialVotingAdvanced from '../contracts/ConfidentialVotingAdvanced.json';
import deploymentInfo from '../contracts/deployment-info.json';

const ContractInterface = ({ account, signer }) => {
  const [loading, setLoading] = useState(true);
  const [basicProposals, setBasicProposals] = useState([]);
  const [advancedProposals, setAdvancedProposals] = useState([]);
  const [votingPower, setVotingPower] = useState({});
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    description: '',
    contractType: 'basic',
    executionDelay: '172800' // 2 days in seconds
  });
  const [contractStatus, setContractStatus] = useState({ basic: 'unknown', advanced: 'unknown' });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [contractOwner, setContractOwner] = useState(null);

  // Initialize read-only contracts using provider (not the signer) for stable reads
  const readProvider = signer?.provider || (window.ethereum ? new ethers.BrowserProvider(window.ethereum) : null);

  const basicContract = readProvider ? new ethers.Contract(
    deploymentInfo.contracts.ConfidentialVoting,
    ConfidentialVoting.abi,
    readProvider
  ) : null;

  const advancedContract = readProvider ? new ethers.Contract(
    deploymentInfo.contracts.ConfidentialVotingAdvanced,
    ConfidentialVotingAdvanced.abi,
    readProvider
  ) : null;

  // Create write-enabled contracts when signer is available
  const basicContractWrite = signer ? new ethers.Contract(
    deploymentInfo.contracts.ConfidentialVoting,
    ConfidentialVoting.abi,
    signer
  ) : null;

  const advancedContractWrite = signer ? new ethers.Contract(
    deploymentInfo.contracts.ConfidentialVotingAdvanced,
    ConfidentialVotingAdvanced.abi,
    signer
  ) : null;

  useEffect(() => {
    loadProposals();
    testContractConnection();
  }, [account, signer]);

  // Show success message
  const showSuccess = (message) => {
    setSuccess(message);
    setTimeout(() => setSuccess(null), 5000); // Auto-hide after 5 seconds
  };

  // Test contract connection with network and code checks
  const testContractConnection = async () => {
    try {
      setContractStatus({ basic: 'unknown', advanced: 'unknown' });

      if (!window.ethereum && !signer) {
        setContractStatus({ basic: 'not_connected', advanced: 'not_connected' });
        setError('Wallet or provider not detected. Please connect MetaMask.');
        return;
      }

      // Use the connected provider for network checks
      const provider = signer?.provider || new ethers.BrowserProvider(window.ethereum);
      const net = await provider.getNetwork();
      const chainId = Number(net.chainId);
      console.log('Connected chainId:', chainId);

      // Verify code exists at addresses on current network
      try {
        const [codeBasic, codeAdvanced] = await Promise.all([
          provider.getCode(deploymentInfo.contracts.ConfidentialVoting),
          provider.getCode(deploymentInfo.contracts.ConfidentialVotingAdvanced)
        ]);

        if (codeBasic === '0x' || codeAdvanced === '0x') {
          console.warn('Contract code not found on current network.', { codeBasic, codeAdvanced });
          setContractStatus({
            basic: codeBasic === '0x' ? 'not_deployed' : 'connected',
            advanced: codeAdvanced === '0x' ? 'not_deployed' : 'connected'
          });
          setError('Current MetaMask network does not match deployment network, or contracts not deployed. Please switch to Localhost:8545 and redeploy.');
          return;
        }
      } catch (codeErr) {
        console.error('Error checking contract code:', codeErr);
      }

      // Test basic contract connection
      try {
        const basicCount = await basicContract.getProposalCount();
        console.log('Basic contract connected, proposal count:', basicCount.toString());
        setContractStatus(prev => ({ ...prev, basic: 'connected' }));
      } catch (err) {
        console.error('Basic contract connection error:', err.message);
        setContractStatus(prev => ({ ...prev, basic: 'error' }));
      }

      // Test advanced contract connection
      try {
        const advancedCount = await advancedContract.getAdvancedProposalCount();
        console.log('Advanced contract connected, proposal count:', advancedCount.toString());
        setContractStatus(prev => ({ ...prev, advanced: 'connected' }));
      } catch (err) {
        console.error('Advanced contract connection error:', err.message);
        setContractStatus(prev => ({ ...prev, advanced: 'error' }));
      }
    } catch (err) {
      console.error('Contract connection test failed:', err);
      setContractStatus({ basic: 'error', advanced: 'error' });
    }
  };

  // Retry mechanism for contract calls
  const retryContractCall = async (contractFunction, maxRetries = 3, delay = 1000) => {
    for (let i = 0; i < maxRetries; i++) {
      try {
        const result = await contractFunction();
        return result;
      } catch (error) {
        if (i === maxRetries - 1) {
          throw error;
        }
        await new Promise(resolve => setTimeout(resolve, delay));
        delay *= 2; // Exponential backoff
      }
    }
  };

  const loadProposals = async () => {
    try {
      setIsLoading(true);
      setError(null);

      console.log('Loading proposals...');
      console.log('Account:', account);
      console.log('Basic contract available:', !!basicContract);
      console.log('Advanced contract available:', !!advancedContract);

      // Check if contracts are available
      if (!basicContract || !advancedContract) {
        console.log('Contracts not available, clearing proposals');
        setBasicProposals([]);
        setAdvancedProposals([]);
        setVotingPower({});
        return;
      }

      // Verify code exists at the deployment addresses on current network
      try {
        const provider = readProvider || (signer?.provider) || (window.ethereum ? new ethers.BrowserProvider(window.ethereum) : null);
        if (provider) {
          const net = await provider.getNetwork();
          console.log('loadProposals: chainId =', Number(net.chainId));
          const [codeBasic, codeAdvanced] = await Promise.all([
            provider.getCode(deploymentInfo.contracts.ConfidentialVoting),
            provider.getCode(deploymentInfo.contracts.ConfidentialVotingAdvanced)
          ]);
          if (codeBasic === '0x' || codeAdvanced === '0x') {
            console.warn('Contract code not found on current network. Skipping reads.', { codeBasic, codeAdvanced });
            setError('Deployed contracts not found on current network. Please switch to local network and redeploy.');
            setBasicProposals([]);
            setAdvancedProposals([]);
            setVotingPower({});
            return;
          }
        }
      } catch (precheckErr) {
        console.warn('Pre-check error:', precheckErr);
      }

      // Load basic proposals
      let basicProposalCount = 0;
      try {
        console.log('Fetching basic proposal count...');
        // Try using getProposalCount() function first
        try {
          basicProposalCount = await retryContractCall(() => basicContract.getProposalCount());
          console.log('Basic proposal count (via getProposalCount):', basicProposalCount.toString());
        } catch (e) {
          // Fallback to reading proposalCounter directly
          console.log('Trying proposalCounter directly...');
          basicProposalCount = await retryContractCall(() => basicContract.proposalCounter());
          console.log('Basic proposal count (via proposalCounter):', basicProposalCount.toString());
        }
      } catch (err) {
        console.error('Error fetching basic proposal count:', err.message);
        basicProposalCount = 0;
      }
      
      const basicPromises = [];
      for (let i = 1; i <= basicProposalCount; i++) {
        basicPromises.push(basicContract.getProposal(i));
      }
      const basicResults = basicProposalCount > 0 ? await Promise.all(basicPromises) : [];
      
      const basicProposalsData = [];
      for (let i = 0; i < basicResults.length; i++) {
        const proposal = basicResults[i];
        console.log(`Basic proposal ${i + 1} data:`, proposal);

        let voteResults = null;
        try {
          console.log(`Getting vote results for basic proposal ${i + 1}...`);
          voteResults = await basicContract.getVoteResults(i + 1);
          console.log(`Vote results for basic proposal ${i + 1}:`, voteResults);
        } catch (err) {
          console.log(`No vote results for basic proposal ${i + 1}:`, err.message);
        }

        // Check if current user has voted
        let hasVoted = false;
        if (account) {
          try {
            hasVoted = await basicContract.hasVoted(i + 1, account);
          } catch (err) {
            console.log(`Error checking vote status for basic proposal ${i + 1}:`, err.message);
          }
        }

        basicProposalsData.push({
          id: i + 1,
          title: proposal.title,
          description: proposal.description,
          deadline: proposal.deadline.toString(),
          finalized: proposal.finalized,
          contract: 'basic',
          hasVoted: hasVoted,
          voteResults: voteResults ? {
            yesVotes: voteResults.yesVotes.toString(),
            noVotes: voteResults.noVotes.toString(),
            abstainVotes: voteResults.abstainVotes.toString(),
            totalVotes: voteResults.totalVotes.toString(),
            passed: voteResults.passed
          } : null
        });
      }

      // Load advanced proposals
      let advancedProposalCount = 0;
      try {
        console.log('Calling advancedContract.getAdvancedProposalCount()...');
        advancedProposalCount = await retryContractCall(() => advancedContract.getAdvancedProposalCount());
        console.log('Advanced proposal count:', advancedProposalCount.toString());
      } catch (err) {
        console.error('Error calling advancedContract.getAdvancedProposalCount() after retries:', err);
        console.error('Error details:', err.message);
        if (err.data) {
          console.error('Error data:', err.data);
        }
        advancedProposalCount = 0;
      }
      
      const advancedPromises = [];
      for (let i = 1; i <= advancedProposalCount; i++) {
        try {
          console.log(`Loading advanced proposal ${i}...`);
          advancedPromises.push(advancedContract.getAdvancedProposal(i));
        } catch (err) {
          console.error(`Error queuing advanced proposal ${i}:`, err);
        }
      }
      
      let advancedResults = [];
      if (advancedPromises.length > 0) {
        try {
          advancedResults = await Promise.all(advancedPromises);
        } catch (err) {
          console.error('Error loading advanced proposals:', err);
          advancedResults = [];
        }
      }
      
      const advancedProposalsData = [];
      for (let i = 0; i < advancedResults.length; i++) {
        const proposal = advancedResults[i];
        console.log(`Advanced proposal ${i + 1} data:`, proposal);

        // Check if current user has voted
        let hasVoted = false;
        if (account) {
          try {
            hasVoted = await advancedContract.hasVoted(i + 1, account);
          } catch (err) {
            console.log(`Error checking vote status for advanced proposal ${i + 1}:`, err.message);
          }
        }

        advancedProposalsData.push({
          id: i + 1,
          title: proposal.title,
          description: proposal.description,
          deadline: proposal.deadline.toString(),
          executionDelay: proposal.executionDelay.toString(),
          finalized: proposal.finalized,
          executed: proposal.executed,
          hasVoted: hasVoted,
          contract: 'advanced'
        });
      }

      setBasicProposals(basicProposalsData);
      setAdvancedProposals(advancedProposalsData);

      // Load voting power and check admin status
      if (account) {
        try {
          // Basic contract doesn't have voting power, just check if authorized
          const basicAuthorized = await basicContract.authorizedVoters(account);

          // Advanced contract has voterPower struct
          const advancedPowerStruct = await advancedContract.voterPower(account);

          setVotingPower({
            basic: basicAuthorized ? '1' : '0',
            advanced: advancedPowerStruct.power.toString()
          });
          console.log('Voting power loaded:', {
            basic: basicAuthorized ? '1 (authorized)' : '0 (not authorized)',
            advanced: advancedPowerStruct.power.toString()
          });

          // Check if current account is the contract owner
          const owner = await basicContract.owner();
          setContractOwner(owner);
          const isOwner = owner.toLowerCase() === account.toLowerCase();
          setIsAdmin(isOwner);
          console.log('Admin check:', {
            owner,
            currentAccount: account,
            isAdmin: isOwner
          });
        } catch (err) {
          console.log('Error loading voting power:', err.message);
          // Continue without voting power if it fails
          setVotingPower({ basic: '0', advanced: '0' });
          setIsAdmin(false);
        }
      }

    } catch (err) {
      console.error('Error loading proposals:', err);
      setError(`Failed to load proposals: ${err.message}`);
    } finally {
      setLoading(false);
      setIsLoading(false);
    }
  };

  const voteOnProposal = async (proposalId, contractType, voteChoice) => {
    try {
      setError('');
      const contract = contractType === 'basic' ? basicContractWrite : advancedContractWrite;

      if (!contract) {
        setError('Contract not available. Please connect your wallet.');
        return;
      }

      // Build encrypted input for FHE basic contract
      // voteChoice: 'yes' | 'no' | 'abstain' -> 1 | 0 | 2
      const abiCoder = ethers.AbiCoder.defaultAbiCoder();
      const choiceCode = voteChoice === 'yes' ? 1 : (voteChoice === 'no' ? 0 : 2);

      let tx;
      if (contractType === 'basic') {
        // For FHE basic: castVote(uint256 proposalId, bytes32 einput, bytes proof)
        // In mock mode, proof can be empty and einput is bytes32 encoded number
        const einputValue = ethers.zeroPadValue(ethers.toBeHex(choiceCode), 32);
        const proof = '0x';
        tx = await contract.castVote(proposalId, einputValue, proof);
      } else {
        // Advanced contract (non-FHE path) stays the same
        const encryptedVote = abiCoder.encode(['uint8'], [choiceCode]);
        const voteHash = ethers.keccak256(
          abiCoder.encode(['uint256', 'address', 'bytes'], [proposalId, account, encryptedVote])
        );
        const signature = await signer.signMessage(ethers.getBytes(voteHash));
        const sig = ethers.Signature.from(signature);

        tx = await contract.castEncryptedVote(
          proposalId,
          encryptedVote,
          {
            r: sig.r,
            s: sig.s,
            v: sig.v
          }
        );
      }

      await tx.wait();
      const voteText = voteChoice === 'yes' ? 'Yes' : voteChoice === 'no' ? 'No' : 'Abstain';
      showSuccess(`${voteText} vote submitted successfully!`);

      // Reload proposals after voting
      await loadProposals();

    } catch (err) {
      console.error('Vote error:', err);
      setError(`Vote failed: ${err.message || 'Please confirm you have voting permission and the proposal is still active.'}`);
    }
  };

  const endVotingEarly = async (proposalId, contractType) => {
    try {
      setError('');
      setIsLoading(true);
      const contract = contractType === 'basic' ? basicContractWrite : advancedContractWrite;

      if (!contract) {
        setError('Contract unavailable. Please connect your wallet.');
        setIsLoading(false);
        return;
      }

      console.log(`Ending voting early for proposal ${proposalId} (${contractType})...`);
      const tx = await contract.endVotingEarly(proposalId, { gasLimit: 300000 });
      console.log('Transaction sent:', tx.hash);
      const receipt = await tx.wait();
      console.log('Transaction confirmed:', receipt);

      showSuccess(`Voting period for proposal #${proposalId} has been ended early! You can now finalize the proposal.`);

      // Reload proposals after ending voting
      await loadProposals();

    } catch (err) {
      console.error('End voting error:', err);
      const errorMessage = err.reason || err.message || 'Unknown error';
      setError(`Failed to end voting early: ${errorMessage}. Please confirm you are the contract owner and the proposal has not been finalized.`);
    } finally {
      setIsLoading(false);
    }
  };

  const createProposal = async () => {
    try {
      setError('');
      setIsLoading(true);

      if (!basicContractWrite || !advancedContractWrite) {
        setError('Contract unavailable. Please connect your wallet.');
        return;
      }

      if (!createForm.title || !createForm.description) {
        setError('Title and description are required.');
        return;
      }

      console.log('Creating proposal:', createForm);

      let tx;
      if (createForm.contractType === 'basic') {
        console.log('Creating basic proposal...');
        tx = await basicContractWrite.createProposal(createForm.title, createForm.description);
      } else {
        console.log('Creating advanced proposal...');
        tx = await advancedContractWrite.createAdvancedProposal(
          createForm.title,
          createForm.description,
          parseInt(createForm.executionDelay)
        );
      }

      console.log('Transaction sent:', tx.hash);
      const receipt = await tx.wait();
      console.log('Transaction confirmed:', receipt);

      // Show success message
      showSuccess(`Proposal "${createForm.title}" created successfully!`);

      // Reset form and reload proposals
      setCreateForm({
        title: '',
        description: '',
        contractType: 'basic',
        executionDelay: '172800'
      });
      setShowCreateForm(false);

      // Reload proposals after creating
      console.log('Proposal created, reloading proposals...');
      await loadProposals();
      console.log('Proposals reloaded after creation');

    } catch (err) {
      console.error('Create proposal error:', err);
      setError(`Failed to create proposal: ${err.message || 'Please confirm you are the contract owner.'}`);
    } finally {
      setIsLoading(false);
    }
  };

  const finalizeProposal = async (proposalId, contractType) => {
    try {
      setError('');
      setIsLoading(true);
      const contract = contractType === 'basic' ? basicContractWrite : advancedContractWrite;
      const contractRead = contractType === 'basic' ? basicContract : advancedContract;

      if (!contract || !contractRead) {
        setError('Contract unavailable. Please connect your wallet.');
        setIsLoading(false);
        return;
      }

      console.log(`Finalizing proposal ${proposalId} (${contractType})...`);

      let tx;
      if (contractType === 'basic') {
        // Basic contract: simple finalize
        console.log('Finalizing basic proposal...');
        tx = await contract.finalizeProposal(proposalId, { gasLimit: 500000 });
      } else {
        // Advanced contract: need to get actual vote counts first
        console.log('Getting vote counts for advanced proposal...');

        // Try to get the proposal data to extract vote counts
        try {
          const proposal = await contractRead.getAdvancedProposal(proposalId);
          console.log('Advanced proposal data:', proposal);

          // In a real FHE system, these would be decrypted off-chain
          // For now, we'll use placeholder values since votes are encrypted
          // TODO: Implement proper FHE decryption flow
          const yesVotes = 0;  // Placeholder - should be decrypted
          const noVotes = 0;   // Placeholder - should be decrypted
          const abstainVotes = 0; // Placeholder - should be decrypted

          const abiCoder = ethers.AbiCoder.defaultAbiCoder();
          const resultHash = ethers.keccak256(
            abiCoder.encode(['uint256', 'uint256', 'uint256'], [yesVotes, noVotes, abstainVotes])
          );

          console.log('Finalizing advanced proposal with counts:', { yesVotes, noVotes, abstainVotes });
          tx = await contract.finalizeAdvancedProposal(
            proposalId,
            yesVotes,
            noVotes,
            abstainVotes,
            resultHash,
            { gasLimit: 600000 }
          );
        } catch (err) {
          console.error('Error getting proposal data:', err);
          throw new Error('Unable to get proposal data. Please confirm the proposal exists and voting period has ended.');
        }
      }

      console.log('Finalize transaction sent:', tx.hash);
      const receipt = await tx.wait();
      console.log('Finalize transaction confirmed:', receipt);

      showSuccess(`Proposal #${proposalId} finalized successfully!${contractType === 'advanced' ? ' (Note: Advanced proposal vote results require off-chain decryption)' : ''}`);

      // Reload proposals after finalizing
      await loadProposals();

    } catch (err) {
      console.error('Finalize error:', err);
      const errorMessage = err.reason || err.message || 'Unknown error';
      setError(`Failed to finalize proposal: ${errorMessage}. Please confirm you are the contract owner and voting period has ended.`);
    } finally {
      setIsLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <p>Loading proposals...</p>
      </div>
    );
  }

  const allProposals = [...basicProposals, ...advancedProposals];

  return (
    <div className="contract-interface">

      {isAdmin && (
        <div className="admin-badge">
          <span className="badge-icon">👑</span>
          <span className="badge-text">Admin Mode</span>
        </div>
      )}

      <div className="interface-header">
        <h2>📋 Active Proposals</h2>
        <div className="account-info">
          <span className="account-label">Your Voting Power:</span>
          <span className="detail-value">
            Basic: {votingPower.basic || 0} | Advanced: {votingPower.advanced || 0}
          </span>
          <div className="contract-status">
            <span className={`status-indicator ${contractStatus.basic}`} title="Basic Contract">
              {contractStatus.basic === 'connected' ? '🟢' :
               contractStatus.basic === 'error' ? '🔴' :
               contractStatus.basic === 'not_connected' ? '⚫' : '⚪'} Basic
            </span>
            <span className={`status-indicator ${contractStatus.advanced}`} title="Advanced Contract">
              {contractStatus.advanced === 'connected' ? '🟢' :
               contractStatus.advanced === 'error' ? '🔴' :
               contractStatus.advanced === 'not_connected' ? '⚫' : '⚪'} Advanced
            </span>
          </div>
          <button onClick={loadProposals} className="refresh-btn" disabled={isLoading}>
            {isLoading ? '⟳ Loading...' : '🔄 Refresh'}
          </button>
        </div>
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="create-proposal-btn"
          disabled={!isAdmin}
          title={!isAdmin ? 'Only admin can create proposals' : 'Create new proposal'}
        >
          ➕ Create New Proposal
        </button>
      </div>

      {showCreateForm && (
        <div className="create-proposal-modal">
          <div className="modal-overlay" onClick={() => setShowCreateForm(false)}></div>
          <div className="modal-content">
            <div className="modal-header">
              <h3>✨ Create New Proposal</h3>
              <button className="close-btn" onClick={() => setShowCreateForm(false)}>✕</button>
            </div>

            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">
                  <span className="label-icon">📝</span>
                  <span className="label-text">Proposal Title</span>
                  <span className="label-required">*</span>
                </label>
                <input
                  type="text"
                  className="form-input"
                  value={createForm.title}
                  onChange={(e) => setCreateForm({...createForm, title: e.target.value})}
                  placeholder="e.g., Upgrade smart contract to v2.0"
                  maxLength="100"
                />
                <div className="input-hint">{createForm.title.length}/100 characters</div>
              </div>

              <div className="form-group">
                <label className="form-label">
                  <span className="label-icon">📄</span>
                  <span className="label-text">Proposal Description</span>
                  <span className="label-required">*</span>
                </label>
                <textarea
                  className="form-textarea"
                  value={createForm.description}
                  onChange={(e) => setCreateForm({...createForm, description: e.target.value})}
                  placeholder="Describe your proposal content, goals and expected outcomes..."
                  rows="5"
                  maxLength="500"
                />
                <div className="input-hint">{createForm.description.length}/500 characters</div>
              </div>

              <div className="form-group">
                <label className="form-label">
                  <span className="label-icon">🔧</span>
                  <span className="label-text">Contract Type</span>
                </label>
                <div className="contract-type-selector">
                  <div
                    className={`contract-option ${createForm.contractType === 'basic' ? 'selected' : ''}`}
                    onClick={() => setCreateForm({...createForm, contractType: 'basic'})}
                  >
                    <div className="option-icon">📊</div>
                    <div className="option-content">
                      <div className="option-title">Basic Contract</div>
                      <div className="option-desc">Simple voting, quick decisions</div>
                    </div>
                    <div className="option-check">{createForm.contractType === 'basic' ? '✓' : ''}</div>
                  </div>

                  <div
                    className={`contract-option ${createForm.contractType === 'advanced' ? 'selected' : ''}`}
                    onClick={() => setCreateForm({...createForm, contractType: 'advanced'})}
                  >
                    <div className="option-icon">🔒</div>
                    <div className="option-content">
                      <div className="option-title">Advanced Contract</div>
                      <div className="option-desc">Weighted voting, delayed execution</div>
                    </div>
                    <div className="option-check">{createForm.contractType === 'advanced' ? '✓' : ''}</div>
                  </div>
                </div>
              </div>

              {createForm.contractType === 'advanced' && (
                <div className="form-group advanced-options">
                  <label className="form-label">
                    <span className="label-icon">⏱️</span>
                    <span className="label-text">Execution Delay</span>
                  </label>
                  <div className="delay-selector">
                    <input
                      type="number"
                      className="form-input delay-input"
                      value={createForm.executionDelay}
                      onChange={(e) => setCreateForm({...createForm, executionDelay: e.target.value})}
                      min="172800"
                    />
                    <span className="delay-unit">seconds</span>
                    <span className="delay-hint">
                      ≈ {Math.floor(createForm.executionDelay / 86400)} days
                    </span>
                  </div>
                  <div className="input-hint">
                    ⚠️ Minimum delay: 172800 seconds (2 days)
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button
                onClick={() => setShowCreateForm(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={createProposal}
                className="btn-primary"
                disabled={!createForm.title || !createForm.description}
              >
                <span className="btn-icon">🚀</span>
                Create Proposal
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="error-message">
          <span className="error-icon">⚠️</span>
          {error}
        </div>
      )}

      <div className="proposals-section">
        <h3>Available Proposals</h3>
        {isLoading && (
            <div className="loading-indicator">
              <div className="spinner"></div>
              <span>Loading proposals...</span>
            </div>
          )}

          {error && (
            <div className="error-message">
              <span className="error-icon">⚠️</span>
              <span className="error-text">{error}</span>
              <button className="error-close" onClick={() => setError(null)}>✕</button>
            </div>
          )}

          {success && (
            <div className="success-message">
              <span className="success-icon">✅</span>
              <span className="success-text">{success}</span>
              <button className="success-close" onClick={() => setSuccess(null)}>✕</button>
            </div>
          )}
        <div className="proposals-grid">
          {allProposals.length === 0 && !isLoading ? (
            <div className="empty-state">
              <div className="empty-icon">📊</div>
              <h3>No Proposals</h3>
              <p>There are currently no active proposals.</p>
              <p>Why not create the first one?</p>
              <button
                className="create-first-proposal-btn"
                onClick={() => setShowCreateForm(true)}
              >
                ➕ Create First Proposal
              </button>
            </div>
          ) : (
            allProposals.map((proposal) => (
              <div key={`${proposal.contract}-${proposal.id}`} className={`proposal-card ${proposal.contract}`}>
                <div className="proposal-header">
                  <h4>{proposal.title}</h4>
                  <span className={`status-badge ${proposal.executed ? 'executed' : proposal.finalized ? 'finalized' : 'active'}`}>
                    {proposal.executed ? 'Executed' : proposal.finalized ? 'Finalized' : 'Active'}
                  </span>
                </div>
                
                <div className="proposal-description">
                  {proposal.description}
                </div>

                <div className="proposal-details">
                  <div className="detail-item">
                    <span className="detail-label">Proposal ID</span>
                    <span className="detail-value">#{proposal.id}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Contract</span>
                    <span className="detail-value">
                      {proposal.contract === 'advanced' ? '🔒 Advanced' : '📊 Basic'}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Deadline</span>
                    <span className="detail-value">{new Date(parseInt(proposal.deadline) * 1000).toLocaleDateString()}</span>
                  </div>
                  {proposal.executionDelay && (
                    <div className="detail-item">
                      <span className="detail-label">Execution Delay</span>
                      <span className="detail-value">{proposal.executionDelay} seconds</span>
                    </div>
                  )}
                  {proposal.voteResults && (
                    <>
                      <div className="detail-item">
                        <span className="detail-label">Yes Votes</span>
                        <span className="detail-value">{proposal.voteResults.yesVotes}</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">No Votes</span>
                        <span className="detail-value">{proposal.voteResults.noVotes}</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">Abstain Votes</span>
                        <span className="detail-value">{proposal.voteResults.abstainVotes}</span>
                      </div>
                    </>
                  )}
                </div>

                {!proposal.finalized && !proposal.executed && (
                  <>
                    {proposal.hasVoted ? (
                      <div className="voted-status">
                        <span className="voted-icon">✅</span>
                        <span className="voted-text">You have voted</span>
                      </div>
                    ) : (
                      <div className="vote-actions">
                        <button
                          onClick={() => voteOnProposal(proposal.id, proposal.contract, 'yes')}
                          className="vote-btn vote-yes"
                        >
                          <span className="vote-icon">✓</span>
                          Yes
                        </button>
                        <button
                          onClick={() => voteOnProposal(proposal.id, proposal.contract, 'no')}
                          className="vote-btn vote-no"
                        >
                          <span className="vote-icon">✕</span>
                          No
                        </button>
                        <button
                          onClick={() => voteOnProposal(proposal.id, proposal.contract, 'abstain')}
                          className="vote-btn vote-abstain"
                        >
                          <span className="vote-icon">○</span>
                          Abstain
                        </button>
                      </div>
                    )}

                    {isAdmin && (
                      <div className="admin-actions">
                        <button
                          onClick={() => endVotingEarly(proposal.id, proposal.contract)}
                          className="admin-btn end-voting-btn"
                          title="Admin: End voting period early"
                        >
                          <span className="btn-icon">⏱️</span>
                          End Voting Early
                        </button>
                        <button
                          onClick={() => finalizeProposal(proposal.id, proposal.contract)}
                          className="admin-btn finalize-btn"
                          title="Admin: Finalize proposal and reveal results"
                        >
                          <span className="btn-icon">🔒</span>
                          Finalize Proposal
                        </button>
                      </div>
                    )}
                  </>
                )}

                {proposal.finalized && (
                  <div className="vote-results">
                    <h5>Final Results</h5>
                    {proposal.voteResults ? (
                      <>
                        <div className="result-item">
                          <span>Yes Votes:</span>
                          <span>{proposal.voteResults.yesVotes}</span>
                        </div>
                        <div className="result-item">
                          <span>No Votes:</span>
                          <span>{proposal.voteResults.noVotes}</span>
                        </div>
                        <div className="result-item">
                          <span>Abstain Votes:</span>
                          <span>{proposal.voteResults.abstainVotes}</span>
                        </div>
                        <div className="result-item passed">
                          <span>Status:</span>
                          <span>{proposal.voteResults.passed ? 'Passed ✓' : 'Failed ✗'}</span>
                        </div>
                      </>
                    ) : (
                      <div className="result-item">
                        <span>Status:</span>
                        <span>Finalized</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="interface-actions">
        <button onClick={loadProposals} className="refresh-btn">
          🔄 Refresh Proposals
        </button>
      </div>
    </div>
  );
};

export default ContractInterface;