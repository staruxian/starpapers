// Window controls
function closeWindow() {
    window.electronAPI.closeWindow();
}

function minimizeWindow() {
    window.electronAPI.minimizeWindow();
}

function maximizeWindow() {
    window.electronAPI.maximizeWindow();
}

// Navigation functionality
document.addEventListener('DOMContentLoaded', () => {
    // Navigation handling
    const navItems = document.querySelectorAll('.nav-item');
    const pages = document.querySelectorAll('.page');
    
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            
            // Remove active class from all items and pages
            navItems.forEach(nav => nav.classList.remove('active'));
            pages.forEach(page => page.classList.remove('active'));
            
            // Add active class to clicked item
            item.classList.add('active');
            
            // Show corresponding page
            const pageId = item.dataset.page + '-page';
            const targetPage = document.getElementById(pageId);
            if (targetPage) {
                targetPage.classList.add('active');
                
                // Load downloaded files when downloads page is opened
                if (item.dataset.page === 'downloads') {
                    loadDownloadedFiles();
                }
            }
        });
    });
    
    // Search form handling
    const searchForm = document.getElementById('search-form');
    const downloadStatus = document.getElementById('download-status');
    
    if (searchForm) {
        searchForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const formData = new FormData(searchForm);
            const data = Object.fromEntries(formData);
            
            showStatus('Downloading...', 'loading');
            
            try {
                const result = await window.electronAPI.downloadPaper(data);
                
                if (result.success) {
                    const successfulDownloads = result.downloads.filter(d => d.success);
                    const failedDownloads = result.downloads.filter(d => !d.success);
                    
                    if (successfulDownloads.length > 0) {
                        showStatus(`Successfully downloaded ${successfulDownloads.length} file(s)`, 'success');
                        
                        // Show download details
                        console.log('Download details:', result);
                        const detailsDiv = document.createElement('div');
                        detailsDiv.style.cssText = 'margin-top: 1rem; padding: 1rem; background: hsl(var(--muted)); border: 1px solid hsl(var(--border)); border-radius: calc(var(--radius) - 2px); font-size: 0.875rem;';
                        
                        let downloadHtml = '<div style="font-weight: 600; margin-bottom: 0.5rem; color: hsl(var(--foreground));">Download Info:</div>';
                        
                        successfulDownloads.forEach(download => {
                            downloadHtml += '<div style="margin-bottom: 0.5rem;">';
                            downloadHtml += `<strong>${download.paperType}:</strong> ${download.fileName}<br>`;
                            downloadHtml += `<strong>Path:</strong> ${download.filePath}<br>`;
                            downloadHtml += `<strong>Size:</strong> ${formatFileSize(download.size)}<br>`;
                            if (download.downloadUrl) {
                                downloadHtml += `<strong>Download URL:</strong> <a href="${download.downloadUrl}" target="_blank" style="color: hsl(var(--primary)); text-decoration: underline;">View URL</a><br>`;
                            }
                            downloadHtml += '</div>';
                        });
                        
                        if (failedDownloads.length > 0) {
                            downloadHtml += '<div style="margin-top: 0.5rem; color: hsl(var(--destructive));"><strong>Failed:</strong><br>';
                            failedDownloads.forEach(download => {
                                downloadHtml += `${download.paperType}: ${download.error}<br>`;
                            });
                            downloadHtml += '</div>';
                        }
                        
                        detailsDiv.innerHTML = downloadHtml;
                        
                        // Remove previous details if any
                        const existingDetails = downloadStatus.nextElementSibling;
                        if (existingDetails && existingDetails.style.cssText.includes('background: hsl(var(--muted))')) {
                            existingDetails.remove();
                        }
                        
                        downloadStatus.insertAdjacentElement('afterend', detailsDiv);
                    } else {
                        showStatus('All downloads failed', 'error');
                    }
                    
                    searchForm.reset();
                } else {
                    showStatus(`Download failed: ${result.error}`, 'error');
                }
            } catch (error) {
                showStatus(`Download failed: ${error.message}`, 'error');
            }
        });
    }
    
    // Load downloaded files
    loadDownloadedFiles();
});

function showStatus(message, type) {
    const statusElement = document.getElementById('download-status');
    if (statusElement) {
        statusElement.textContent = message;
        statusElement.className = `status-message ${type}`;
        statusElement.style.display = 'block';
        
        // Hide message after 5 seconds for success messages
        if (type === 'success') {
            setTimeout(() => {
                statusElement.style.display = 'none';
            }, 5000);
        }
    }
}

async function loadDownloadedFiles() {
    const downloadsList = document.getElementById('downloads-list');
    if (!downloadsList) return;
    
    try {
        const files = await window.electronAPI.getDownloadedFiles();
        
        if (files.length === 0) {
            downloadsList.innerHTML = '<div class="empty-state">No downloaded papers found.</div>';
            return;
        }
        
        // Organize files by subject > year > month > paper
        const organizedFiles = {};
        
        files.forEach(file => {
            // Parse filename: subjectCode_monthYear_paperType_paperNum.pdf
            const match = file.name.match(/(.+?)_(.+?)(\d{2})_(.+?)_(.+?)\.pdf/);
            if (match) {
                const [, subjectCode, month, year, paperType, paperNum] = match;
                const fullYear = '20' + year;
                
                if (!organizedFiles[subjectCode]) {
                    organizedFiles[subjectCode] = {};
                }
                if (!organizedFiles[subjectCode][fullYear]) {
                    organizedFiles[subjectCode][fullYear] = {};
                }
                if (!organizedFiles[subjectCode][fullYear][month]) {
                    organizedFiles[subjectCode][fullYear][month] = {};
                }
                if (!organizedFiles[subjectCode][fullYear][month][paperNum]) {
                    organizedFiles[subjectCode][fullYear][month][paperNum] = [];
                }
                
                organizedFiles[subjectCode][fullYear][month][paperNum].push({
                    ...file,
                    paperType: paperType === 'qp' ? 'Question Paper' : 'Mark Scheme'
                });
            }
        });
        
        // Build the HTML structure
        let html = '';
        Object.keys(organizedFiles).sort().forEach(subject => {
            html += `<div class="subject-section">
                <h3 class="subject-header">${subject}</h3>`;
            
            Object.keys(organizedFiles[subject]).sort((a, b) => b.localeCompare(a)).forEach(year => {
                html += `<div class="year-section">
                    <h4 class="year-header">${year}</h4>`;
                
                Object.keys(organizedFiles[subject][year]).sort().forEach(month => {
                    html += `<div class="month-section">
                        <h5 class="month-header">${month}</h5>`;
                    
                    Object.keys(organizedFiles[subject][year][month]).sort().forEach(paperNum => {
                        const papers = organizedFiles[subject][year][month][paperNum];
                        html += `<div class="paper-section">
                            <div class="paper-header">Paper ${paperNum}</div>`;
                        
                        papers.forEach(paper => {
                            html += `
                                <div class="download-item">
                                    <div class="file-actions">
                                        <button class="btn-view" onclick="viewFile('${paper.path}')" title="View file">
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                                <circle cx="12" cy="12" r="3"></circle>
                                            </svg>
                                            View
                                        </button>
                                    </div>
                                    <div class="file-info">
                                        <div class="file-name">${paper.paperType}</div>
                                        <div class="file-path">${paper.path}</div>
                                    </div>
                                    <div class="file-size">${formatFileSize(paper.size)}</div>
                                </div>`;
                        });
                        
                        html += '</div>';
                    });
                    
                    html += '</div>';
                });
                
                html += '</div>';
            });
            
            html += '</div>';
        });
        
        downloadsList.innerHTML = html;
        
    } catch (error) {
        downloadsList.innerHTML = '<div class="empty-state">Error loading files.</div>';
    }
}

function viewFile(filePath) {
    // Create full screen viewer
    const viewer = document.createElement('div');
    viewer.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: white;
        z-index: 1000;
        display: flex;
        flex-direction: column;
    `;
    
    viewer.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 1rem; border-bottom: 1px solid hsl(var(--border)); background: hsl(var(--background));">
            <h3 style="margin: 0; color: hsl(var(--foreground)); font-size: 1rem;">PDF Viewer</h3>
            <button onclick="closeViewer()" style="background: hsl(var(--secondary)); color: hsl(var(--secondary-foreground)); border: 1px solid hsl(var(--border)); padding: 0.5rem 1rem; border-radius: calc(var(--radius) - 2px); cursor: pointer; font-size: 0.875rem;">Close</button>
        </div>
        <iframe src="${filePath}" style="flex: 1; width: 100%; border: none;"></iframe>
    `;
    
    viewer.id = 'pdf-viewer';
    document.body.appendChild(viewer);
    
    // Add escape key listener
    document.addEventListener('keydown', handleEscape);
}

function closeViewer() {
    const viewer = document.getElementById('pdf-viewer');
    if (viewer) {
        viewer.remove();
        document.removeEventListener('keydown', handleEscape);
    }
}

function handleEscape(e) {
    if (e.key === 'Escape') {
        closeViewer();
    }
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}