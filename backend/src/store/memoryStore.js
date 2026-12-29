function emptyState() {
  return {
    datasetId: null,
    filename: null,
    uploadedAt: null,
    transactions: [],
    lastDetection: null
  };
}

let state = emptyState();

function setDataset({ filename, transactions }) {
  state = {
    ...emptyState(),
    datasetId: `ds_${Date.now()}`,
    filename: filename || 'uploaded.csv',
    uploadedAt: new Date().toISOString(),
    transactions
  };
  return state;
}

function setLastDetection(result) {
  state.lastDetection = result;
}

function getState() {
  return state;
}

function reset() {
  state = emptyState();
}

module.exports = {
  setDataset,
  setLastDetection,
  getState,
  reset
};
