const fs = require('fs');
const csv = require('csv-parser');
const { stripBom, getMissingColumns, validateRow } = require('./validation');

function ingestCsvFile(filePath) {
  return new Promise((resolve, reject) => {
    const accepted = [];
    const rejected = [];
    const seenIds = new Set();
    let rowNumber = 1; // row 1 is the header
    let settled = false;

    const done = (fn, value) => {
      if (settled) return;
      settled = true;
      fs.unlink(filePath, () => {});
      fn(value);
    };

    const stream = fs.createReadStream(filePath);

    stream
      .on('error', (err) => done(reject, err))
      .pipe(csv({ mapHeaders: ({ header }) => stripBom(header) }))
      .on('headers', (headers) => {
        const missing = getMissingColumns(headers);
        if (missing.length > 0) {
          stream.destroy();
          const err = new Error('Missing required CSV columns');
          err.status = 400;
          err.missing_columns = missing;
          done(reject, err);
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
        accepted.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));

        done(resolve, {
          accepted,
          rejected,
          accepted_count: accepted.length,
          rejected_count: rejected.length,
          rejected_rows: rejected,
          sample_transactions: accepted.slice(0, 5)
        });
      })
      .on('error', (err) => done(reject, err));
  });
}

module.exports = {
  ingestCsvFile
};
