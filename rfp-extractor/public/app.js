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
        currentStep = step;
        document.querySelectorAll('.wizard-step').forEach(s => s.classList.add('hidden'));
        document.getElementById(`step-${step}-section`).classList.remove('hidden');
        document.querySelectorAll('.step').forEach((s, idx) => {
            if (idx + 1 <= step) s.classList.add('active');
            else s.classList.remove('active');
        });

        if (step === 3) renderFinalAssignmentTable();
        if (step === 4) initEmailPreview();
        if (step === 5) renderSentSummary();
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

    // --- EXPORT ---
    exportBtn5.addEventListener('click', () => {
        const report = {
            metadata: { title: "RFP Final Report", date: new Date().toLocaleDateString() },
            vendors: vendors.map(v => ({...v, ...sentVendors[v.name]})),
            items: tableData
        };
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(report, null, 2));
        const a = document.createElement('a');
        a.href = dataStr; a.download = `Final_Report.json`; a.click();
    });
});
