document.addEventListener('DOMContentLoaded', () => {
    // State
    let currentStep = 1;
    let tableData = [];
    let vendors = []; 
    let sentVendors = {}; // { vendorName: { timestamp: string, status: 'Sent' } }
    
    // Selectors
    const fileInput = document.getElementById('file-input');
    const dropZone = document.getElementById('drop-zone');
    const loading = document.getElementById('loading');
    const tableBody = document.getElementById('table-body');
    const finalTableBody = document.getElementById('final-table-body');
    const vendorListUl = document.getElementById('vendor-list-ul');
    const vendorNameInput = document.getElementById('vendor-name-input');
    const vendorEmailInput = document.getElementById('vendor-email-input');
    
    // Step 4 Selectors
    const vendorPreviewSelect = document.getElementById('vendor-preview-select');
    const previewVendorEmail = document.getElementById('preview-vendor-email');
    const previewTableBody = document.getElementById('preview-table-body');
    const currentDateSpan = document.getElementById('current-date-span');
    const sendMailBtn = document.getElementById('send-mail-btn');
    
    // Step 5 Selectors
    const sentStatusBody = document.getElementById('sent-status-body');

    // Navigation Buttons
    const gotoStep3Btn = document.getElementById('goto-step-3');
    const gotoStep4Btn = document.getElementById('goto-step-4');
    const gotoStep5Btn = document.getElementById('goto-step-5');
    const backToStep2Btn = document.getElementById('back-to-step-2');
    const backToStep3Btn = document.getElementById('back-to-step-3');
    const backToStep4Btn = document.getElementById('back-to-step-4');
    const addRowBtn = document.getElementById('add-row-btn');
    const addVendorBtn = document.getElementById('add-vendor-btn');
    const exportBtn5 = document.getElementById('export-btn-step-5');

    // Set today's date in preview
    const today = new Date();
    currentDateSpan.innerText = today.toLocaleDateString('en-GB');

    // --- STEP 1: UPLOAD ---
    dropZone.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => handleFileUpload(e.target.files[0]));

    async function handleFileUpload(file) {
        if (!file) return;
        const formData = new FormData();
        formData.append('file', file);
        loading.classList.remove('hidden');
        dropZone.classList.add('hidden');
        try {
            const res = await fetch('/upload', { method: 'POST', body: formData });
            tableData = await res.json();
            tableData.forEach(row => row.assignedVendors = []);
            renderTable();
            goToStep(2);
        } catch (err) {
            alert('Error parsing file.');
            dropZone.classList.remove('hidden');
        } finally {
            loading.classList.add('hidden');
        }
    }

    // --- NAVIGATION ---
    function goToStep(step) {
        const prevSection = document.querySelector('.wizard-step:not(.hidden)');
        const nextSection = document.getElementById(`step-${step}-section`);
        
        if (prevSection && prevSection !== nextSection) {
            prevSection.style.opacity = '0';
            prevSection.style.transform = 'translateY(-10px)';
            
            setTimeout(() => {
                prevSection.classList.add('hidden');
                prevSection.style.opacity = '';
                prevSection.style.transform = '';
                
                showNext();
            }, 300);
        } else {
            showNext();
        }

        function showNext() {
            currentStep = step;
            nextSection.classList.remove('hidden');
            
            // Stepper update
            document.querySelectorAll('.step').forEach((s, idx) => {
                if (idx + 1 <= step) s.classList.add('active');
                else s.classList.remove('active');
            });

            if (step === 3) renderFinalAssignmentTable();
            if (step === 4) initEmailPreview();
            if (step === 5) renderSentSummary();
            
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }

    gotoStep3Btn.addEventListener('click', () => goToStep(3));
    gotoStep4Btn.addEventListener('click', () => {
        if (vendors.length === 0) { alert('Please add at least one vendor.'); return; }
        goToStep(4);
    });
    gotoStep5Btn.addEventListener('click', () => goToStep(5));
    backToStep2Btn.addEventListener('click', () => goToStep(2));
    backToStep3Btn.addEventListener('click', () => goToStep(3));
    backToStep4Btn.addEventListener('click', () => goToStep(4));

    // --- STEP 2: EDIT ITEMS ---
    function renderTable() {
        tableBody.innerHTML = '';
        tableData.forEach((row, index) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><input type="text" class="cell-edit" value="${row.sNo}" onchange="updateData(${index}, 'sNo', this.value)"></td>
                <td><textarea class="cell-edit item-description" onchange="updateData(${index}, 'description', this.value)">${row.description}</textarea></td>
                <td><input type="text" class="cell-edit" value="${row.quantity}" onchange="updateData(${index}, 'quantity', this.value)"></td>
                <td><button class="btn btn-secondary" onclick="deleteRow(${index})"><i class="fa-solid fa-trash"></i></button></td>
            `;
            tableBody.appendChild(tr);
        });
    }

    window.updateData = (index, field, value) => { tableData[index][field] = value; };
    window.deleteRow = (index) => { if (confirm('Delete row?')) { tableData.splice(index, 1); renderTable(); } };
    addRowBtn.addEventListener('click', () => {
        const nextId = tableData.length > 0 ? Math.max(...tableData.map(r => parseInt(r.sNo) || 0)) + 1 : 1;
        tableData.push({ sNo: nextId, description: 'New Item', quantity: '1', assignedVendors: [] });
        renderTable();
    });

    // --- STEP 3: VENDORS ---
    addVendorBtn.addEventListener('click', () => {
        const name = vendorNameInput.value.trim();
        const email = vendorEmailInput.value.trim();
        if (name && email && !vendors.find(v => v.name === name)) {
            vendors.push({ name, email });
            vendorNameInput.value = '';
            vendorEmailInput.value = '';
            renderVendorList();
            renderFinalAssignmentTable();
        }
    });

    function renderVendorList() {
        vendorListUl.innerHTML = '';
        vendors.forEach((vendor, idx) => {
            const li = document.createElement('li');
            li.className = 'vendor-item';
            li.innerHTML = `
                <div class="vendor-details">
                    <span class="name">${vendor.name}</span>
                    <span class="email">${vendor.email}</span>
                </div>
                <button onclick="removeVendor(${idx})"><i class="fa-solid fa-xmark"></i></button>`;
            vendorListUl.appendChild(li);
        });
    }

    window.removeVendor = (idx) => {
        const removed = vendors.splice(idx, 1)[0].name;
        tableData.forEach(item => {
            item.assignedVendors = item.assignedVendors.filter(v => v !== removed);
        });
        renderVendorList();
        renderFinalAssignmentTable();
    };

    function renderFinalAssignmentTable() {
        finalTableBody.innerHTML = '';
        tableData.forEach((item, itemIdx) => {
            const tr = document.createElement('tr');
            const vendorCheckboxes = vendors.map(vendor => {
                const escapedName = vendor.name.replace(/'/g, "\\'");
                return `
                    <label class="vendor-checkbox-label">
                        <input type="checkbox" ${item.assignedVendors.includes(vendor.name) ? 'checked' : ''} 
                               onchange="toggleVendorForItem(${itemIdx}, '${escapedName}')">
                        ${vendor.name}
                    </label>
                `;
            }).join('');

            tr.innerHTML = `
                <td>${item.sNo}</td>
                <td><div style="font-size: 0.8rem; white-space: pre-wrap; font-family: monospace; max-height: 100px; overflow-y: auto;">${item.description}</div></td>
                <td class="vendor-checkbox-group">${vendorCheckboxes || '<small style="color:#64748b">No vendors added</small>'}</td>
            `;
            finalTableBody.appendChild(tr);
        });
    }

    window.toggleVendorForItem = (itemIdx, vendorName) => {
        const assigned = tableData[itemIdx].assignedVendors;
        const idx = assigned.indexOf(vendorName);
        if (idx > -1) assigned.splice(idx, 1);
        else assigned.push(vendorName);
    };

    // --- STEP 4: EMAIL PREVIEW ---
    function initEmailPreview() {
        if (vendors.length === 0) return;
        vendorPreviewSelect.innerHTML = vendors.map(v => `<option value="${v.name}">${v.name}</option>`).join('');
        updatePreview();
    }

    vendorPreviewSelect.addEventListener('change', updatePreview);

    function updatePreview() {
        const selectedName = vendorPreviewSelect.value;
        const vendor = vendors.find(v => v.name === selectedName);
        if (!vendor) return;
        previewVendorEmail.innerText = vendor.email;
        const assignedItems = tableData.filter(item => item.assignedVendors.includes(selectedName));
        previewTableBody.innerHTML = '';
        if (assignedItems.length === 0) {
            previewTableBody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding: 2rem;">No items assigned.</td></tr>';
        } else {
            assignedItems.forEach(item => {
                const tr = document.createElement('tr');
                tr.innerHTML = `<td>${item.sNo}</td><td style="white-space: pre-wrap;">${item.description}</td><td>${item.quantity}</td>`;
                previewTableBody.appendChild(tr);
            });
        }
    }

    // SEND MAIL SIMULATION
    sendMailBtn.addEventListener('click', async () => {
        const selectedName = vendorPreviewSelect.value;
        const vendor = vendors.find(v => v.name === selectedName);
        if (!vendor) return;

        sendMailBtn.disabled = true;
        sendMailBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending Mail...';

        // Mock delay 1.5s
        await new Promise(resolve => setTimeout(resolve, 1500));

        // Mark as sent
        sentVendors[selectedName] = {
            timestamp: new Date().toLocaleTimeString(),
            status: 'Sent'
        };

        sendMailBtn.disabled = false;
        sendMailBtn.innerHTML = '<i class="fa-solid fa-check"></i> Mail Sent Successfully!';
        sendMailBtn.classList.remove('btn-primary');
        sendMailBtn.classList.add('btn-success');
        
        setTimeout(() => {
            sendMailBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Send Mail to Selected Vendor';
            sendMailBtn.classList.add('btn-primary');
            sendMailBtn.classList.remove('btn-success');
        }, 3000);
    });

    // --- STEP 5: SENT SUMMARY ---
    function renderSentSummary() {
        sentStatusBody.innerHTML = '';
        vendors.forEach(vendor => {
            const sentInfo = sentVendors[vendor.name];
            const assignedCount = tableData.filter(item => item.assignedVendors.includes(vendor.name)).length;
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="font-weight: 600;">${vendor.name}</td>
                <td>${vendor.email}</td>
                <td style="text-align: center;">${assignedCount} items</td>
                <td><span class="status-badge ${sentInfo ? 'status-sent' : 'status-pending'}">${sentInfo ? 'Sent' : 'Pending'}</span></td>
                <td>${sentInfo ? sentInfo.timestamp : '-'}</td>
            `;
            sentStatusBody.appendChild(tr);
        });
    }

    // --- EXPORT PDF ---
    exportBtn5.addEventListener('click', async () => {
        if (typeof html2pdf === 'undefined') {
            alert('PDF library not loaded. Please check your internet connection and try again.');
            return;
        }

        const dateStr = new Date().toLocaleDateString('en-GB');
        const year = new Date().getFullYear();
        
        // Construct a complete HTML document as a string
        const htmlContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: Arial, sans-serif; padding: 40px; color: #1e293b; background: white; }
                    .header { border-bottom: 3px solid #0f172a; padding-bottom: 20px; margin-bottom: 30px; display: block; overflow: auto; }
                    .header-left { float: left; width: 60%; }
                    .header-right { float: right; width: 35%; text-align: right; color: #64748b; font-size: 14px; }
                    h1 { font-size: 32px; color: #0f172a; margin: 0; }
                    h1 span { color: #4f46e5; }
                    h2 { font-size: 18px; color: #ffffff; background: #1e293b; padding: 10px 15px; border-radius: 4px; text-transform: uppercase; margin-top: 30px; }
                    table { width: 100%; border-collapse: collapse; margin-top: 15px; }
                    th { background: #f1f5f9; color: #0f172a; text-align: left; font-weight: 700; padding: 12px; border-bottom: 2px solid #94a3b8; font-size: 12px; }
                    td { padding: 12px; border-bottom: 1px solid #e2e8f0; font-size: 14px; vertical-align: top; }
                    .status-sent { background: #dcfce7; color: #166534; padding: 4px 10px; border-radius: 12px; font-size: 11px; font-weight: 700; }
                    .status-pending { background: #fee2e2; color: #991b1b; padding: 4px 10px; border-radius: 12px; font-size: 11px; font-weight: 700; }
                    .footer { margin-top: 60px; padding-top: 20px; border-top: 1px solid #e2e8f0; color: #94a3b8; font-size: 11px; overflow: auto; }
                    .material-desc { font-family: 'Courier New', monospace; font-size: 12px; white-space: pre-wrap; color: #334155; }
                </style>
            </head>
            <body>
                <div class="header">
                    <div class="header-left">
                        <h1>RFP <span>Wizard</span></h1>
                        <div style="font-weight: bold; margin-top: 10px; color: #1e293b;">FINAL QUOTATION REPORT</div>
                    </div>
                    <div class="header-right">
                        <div style="font-weight: bold; color: #4f46e5; font-size: 18px;">GALAXY</div>
                        <div>Supply & Service Co.</div>
                        <div style="margin-top: 8px;">Date: ${dateStr}</div>
                        <div>Ref: GXY-RFP-${year}-${Math.floor(Math.random() * 900) + 100}</div>
                    </div>
                </div>

                <div class="section">
                    <h2>1. Vendor Communication Summary</h2>
                    <table>
                        <thead>
                            <tr>
                                <th>Vendor Name</th>
                                <th>Mail ID</th>
                                <th style="text-align: center;">Status</th>
                                <th style="text-align: right;">Sent Time</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${vendors.length > 0 ? vendors.map(v => `
                                <tr>
                                    <td style="font-weight: bold;">${v.name}</td>
                                    <td>${v.email}</td>
                                    <td style="text-align: center;">
                                        <span class="${sentVendors[v.name] ? 'status-sent' : 'status-pending'}">
                                            ${sentVendors[v.name] ? 'SENT' : 'PENDING'}
                                        </span>
                                    </td>
                                    <td style="text-align: right; color: #64748b;">${sentVendors[v.name] ? sentVendors[v.name].timestamp : '-'}</td>
                                </tr>
                            `).join('') : '<tr><td colspan="4" style="text-align: center;">No vendors added</td></tr>'}
                        </tbody>
                    </table>
                </div>

                <div class="section">
                    <h2>2. Detailed Material Requirements</h2>
                    <table>
                        <thead>
                            <tr>
                                <th style="width: 40px; text-align: center;">S#</th>
                                <th>Description</th>
                                <th style="width: 60px; text-align: center;">Qty</th>
                                <th style="width: 150px;">Assigned To</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${tableData.map(item => `
                                <tr>
                                    <td style="text-align: center; color: #64748b;">${item.sNo}</td>
                                    <td class="material-desc">${item.description}</td>
                                    <td style="text-align: center; font-weight: bold;">${item.quantity}</td>
                                    <td>${item.assignedVendors.length > 0 ? item.assignedVendors.join(', ') : 'None'}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>

                <div class="footer">
                    <div style="float: left;">Confidential Business Document - Galaxy Supply & Service</div>
                    <div style="float: right;">Generated on ${dateStr} | Page 1 of 1</div>
                </div>
            </body>
            </html>
        `;

        const opt = {
            margin:       10,
            filename:     `RFP_Final_Report_${dateStr.replace(/\//g, '-')}.pdf`,
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false },
            jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        try {
            exportBtn5.disabled = true;
            exportBtn5.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating PDF...';
            
            // Pass the HTML string directly to html2pdf
            await html2pdf().from(htmlContent).set(opt).save();
            
            exportBtn5.innerHTML = '<i class="fa-solid fa-check"></i> Report Downloaded';
        } catch (err) {
            console.error('PDF Generation Error:', err);
            alert('Failed to generate PDF. You can try printing the page (Ctrl+P) as a workspace alternative.');
        } finally {
            exportBtn5.disabled = false;
            setTimeout(() => {
                exportBtn5.innerHTML = '<i class="fa-solid fa-file-export"></i> Download Final Report';
            }, 3000);
        }
    });
});
