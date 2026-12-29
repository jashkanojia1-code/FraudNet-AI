let state = {
  datasetId: null,
  filename: null,
  uploadedAt: null,
  transactions: [],
  lastDetection: null
};

function setDataset({ filename, transactions }) {
  state = {
    datasetId: `ds_${Date.now()}`,
    filename: filename || 'uploaded.csv',
    uploadedAt: new Date().toISOString(),
    transactions,
    lastDetection: null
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
  state = {
    datasetId: null,
    filename: null,
    uploadedAt: null,
    transactions: [],
    lastDetection: null
  };
}

module.exports = {
  setDataset,
  setLastDetection,
  getState,
  reset
};
