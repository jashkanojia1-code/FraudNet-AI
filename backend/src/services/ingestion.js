const fs = require('fs');
const csv = require('csv-parser');
const { getMissingColumns, validateRow } = require('./validation');

function ingestCsvFile(filePath) {
  return new Promise((resolve, reject) => {
    const accepted = [];
    const rejected = [];
    const seenIds = new Set();
    let rowNumber = 1; // Header is row 1
    let missingColumns = [];
    let settled = false;

    const cleanup = () => {
      fs.unlink(filePath, () => {});
    };

    const finishResolve = (payload) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(payload);
    };

    const finishReject = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const stream = fs.createReadStream(filePath);

    stream
      .on('error', finishReject)
      .pipe(
        csv({
          mapHeaders: ({ header }) => String(header).replace(/^\uFEFF/, '').trim()
        })
      )
      .on('headers', (headers) => {
        missingColumns = getMissingColumns(headers);
        if (missingColumns.length > 0) {
          stream.destroy();
          const err = new Error('Missing required CSV columns');
          err.status = 400;
          err.missing_columns = missingColumns;
          finishReject(err);
        }
      })
      .on('data', (row) => {
        if (settled) return;
        rowNumber += 1;
        const result = validateRow(row, rowNumber, seenIds);
        if (result.valid) {
          accepted.push(result.normalized);
        } else {
          rejected.push(result.errorRecord);
        }
      })
      .on('end', () => {
        if (settled) return;
        // Sort of timestamp before graph analysis
        accepted.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

        finishResolve({
          accepted,
          rejected,
          accepted_count: accepted.length,
          rejected_count: rejected.length,
          rejected_rows: rejected,
          sample_transactions: accepted.slice(0, 5)
        });
      })
      .on('error', finishReject);
  });
}

module.exports = {
  ingestCsvFile
};
