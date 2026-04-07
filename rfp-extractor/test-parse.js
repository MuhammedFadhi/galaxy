const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'SEC  RFP- C001678932.doc');
const html = fs.readFileSync(filePath, 'utf8');
const $ = cheerio.load(html);
const items = [];

const rows = $('tr').toArray();
let currentItem = null;
let isMaterialsSection = false;

rows.forEach((row) => {
    const $row = $(row);
    const text = $row.text().trim();

    if (text.includes('Materials Required')) {
        isMaterialsSection = true;
        return;
    }

    if (!isMaterialsSection) return;

    const titleCell = $row.find('.titleFieldValue');
    if (titleCell.length > 0) {
        const titleText = titleCell.text().trim();
        if (/^\d+/.test(titleText)) {
            if (currentItem) items.push(currentItem);
            currentItem = {
                id: items.length + 1,
                name: titleText,
                description: '',
                quantity: '',
                technicalDetails: ''
            };
        }
    }

    if (currentItem) {
        const descCell = $row.find('.descriptionFieldValue');
        const labelCell = $row.find('.fieldLabel, .fieldValue');
        const labelText = labelCell.first().text().trim();

        if (labelText === 'Quantity') {
            currentItem.quantity = descCell.text().trim();
        } else if (labelText === 'Material PO Text') {
            currentItem.technicalDetails = descCell.text().trim();
        } else if ($row.find('.descriptionFieldValue').length > 0 && !labelText) {
            if (!currentItem.description) {
                currentItem.description = descCell.text().trim();
            }
        }
    }
});

if (currentItem) items.push(currentItem);

const formattedItems = items.map(item => ({
    sNo: item.id,
    description: `${item.name}\n${item.description}\n${item.technicalDetails}`.trim(),
    quantity: item.quantity
}));

console.log(JSON.stringify(formattedItems, null, 2));
