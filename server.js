const express = require('express');
const multer = require('multer');
const cheerio = require('cheerio');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const upload = multer({ dest: '/tmp/uploads' });

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/upload', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).send('No file uploaded.');
    }

    try {
        const filePath = req.file.path;
        const html = fs.readFileSync(filePath, 'utf8');
        const $ = cheerio.load(html);
        const items = [];

        // In Ariba HTML exports, items are often in a table under "Materials Required"
        // Let's find all rows (tr)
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
                // Match items starting with a number (like "8 10...")
                if (/^\d+/.test(titleText)) {
                    if (currentItem) items.push(currentItem);
                    currentItem = {
                        id: items.length + 1,
                        name: titleText,
                        description: '',
                        quantity: '',
                        technicalDetails: []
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
                    // Clean up the complex technical text
                    let techText = descCell.text().trim();
                    techText = techText.replace(/;Material PO text:/gi, '');
                    
                    const lines = techText.split('\n')
                        .map(l => l.trim().replace(/;$/, '')) // Remove trailing semicolon
                        .filter(l => l.length > 0);
                    
                    currentItem.technicalDetails = lines;
                } else if ($row.find('.descriptionFieldValue').length > 0 && !labelText) {
                    if (!currentItem.description) {
                        const subTitle = descCell.text().trim();
                        if (subTitle && subTitle !== currentItem.name) {
                            currentItem.description = subTitle;
                        }
                    }
                }
            }
        });

        if (currentItem) items.push(currentItem);

        fs.unlinkSync(filePath);

        const formattedItems = items.map(item => {
            // Build a vertical list of description properties
            let descParts = [];
            if (item.description) descParts.push(item.description);
            if (item.technicalDetails.length > 0) {
                descParts = [...descParts, ...item.technicalDetails];
            }
            
            return {
                sNo: item.id,
                description: descParts.join('\n'),
                quantity: item.quantity
            };
        });

        res.json(formattedItems);
    } catch (error) {
        console.error(error);
        res.status(500).send('Error parsing file.');
    }
});

const PORT = process.env.PORT || 3000;
if (process.env.NODE_ENV !== 'production') {
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}

module.exports = app;
