// Hepatix AI Client Logic
document.addEventListener("DOMContentLoaded", () => {
    // DOM Elements - Pages & Navigation
    const navPredict = document.getElementById("nav-predict");
    const navMetrics = document.getElementById("nav-metrics");
    const navDataset = document.getElementById("nav-dataset");

    const sectionPredict = document.getElementById("section-predict");
    const sectionMetrics = document.getElementById("section-metrics");
    const sectionDataset = document.getElementById("section-dataset");

    const pageTitle = document.getElementById("page-title");
    const pageSubtitle = document.getElementById("page-subtitle");

    // DOM Elements - Diagnosis Form & Results
    const diagnosisForm = document.getElementById("prediction-form");
    const btnFillNormal = document.getElementById("btn-fill-normal");
    const btnFillCirrhotic = document.getElementById("btn-fill-cirrhotic");
    
    const resultIdleView = document.getElementById("result-idle-view");
    const resultLoadingView = document.getElementById("result-loading-view");
    const resultActiveView = document.getElementById("result-active-view");

    // Charts references
    let importanceChart = null;
    let stagePieChart = null;

    // --- Page Routing ---
    function switchPage(activeBtn, activeSection, title, subtitle) {
        // Toggle Sidebar
        document.querySelectorAll(".nav-item").forEach(btn => btn.classList.remove("active"));
        activeBtn.classList.add("active");

        // Toggle Sections
        document.querySelectorAll(".page-section").forEach(sec => sec.classList.remove("active-section"));
        activeSection.classList.add("active-section");

        // Set Title
        pageTitle.textContent = title;
        pageSubtitle.textContent = subtitle;
    }

    navPredict.addEventListener("click", () => {
        switchPage(navPredict, sectionPredict, "Patient Diagnosis", "Analyze clinical biomarkers to estimate liver cirrhosis risk and staging.");
    });

    navMetrics.addEventListener("click", () => {
        switchPage(navMetrics, sectionMetrics, "Model Performance", "Detailed breakdown of the Random Forest model metrics and validation scores.");
    });

    navDataset.addEventListener("click", () => {
        switchPage(navDataset, sectionDataset, "Dataset Explorer", "View aggregate stats and distribution ratios of the clinical study cohort.");
    });

    // --- Fill Mock Patient Buttons ---
    const mockPatients = {
        normal: {
            Age: 38.4, Sex: "F", Ascites: "N", Hepatomegaly: "N", Spiders: "N", Edema: "N",
            Bilirubin: 0.7, Albumin: 4.2, Cholesterol: 195, Triglycerides: 90,
            SGOT: 28.5, Alk_Phos: 110, Copper: 45, Platelets: 310, Prothrombin: 11.1
        },
        cirrhotic: {
            Age: 59.8, Sex: "M", Ascites: "Y", Hepatomegaly: "Y", Spiders: "Y", Edema: "Y",
            Bilirubin: 14.8, Albumin: 2.1, Cholesterol: 420, Triglycerides: 205,
            SGOT: 165.2, Alk_Phos: 3200, Copper: 280, Platelets: 78, Prothrombin: 15.2
        }
    };

    function fillForm(patientKey) {
        const patient = mockPatients[patientKey];
        Object.keys(patient).forEach(key => {
            const input = document.getElementById(key);
            if (input) {
                input.value = patient[key];
            }
        });
        
        // Scroll to form header on mobile
        document.querySelector(".form-card").scrollIntoView({ behavior: 'smooth' });
    }

    btnFillNormal.addEventListener("click", () => fillForm("normal"));
    btnFillCirrhotic.addEventListener("click", () => fillForm("cirrhotic"));

    // --- Prediction API Submission ---
    diagnosisForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        // 1. Show Loading State
        resultIdleView.classList.add("d-none");
        resultActiveView.classList.add("d-none");
        resultLoadingView.classList.remove("d-none");

        // 2. Collect Form Data
        const formData = new FormData(diagnosisForm);
        const payload = {};
        formData.forEach((value, key) => {
            payload[key] = value;
        });

        try {
            // 3. Make POST Request
            const response = await fetch("/predict", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.error || "Server error occurred.");
            }

            const data = await response.json();
            
            // 4. Update UI with Results
            setTimeout(() => { // Subtle delay for medical feel
                displayResults(data.prediction, payload);
            }, 600);

        } catch (error) {
            alert(`Error: ${error.message}`);
            resultLoadingView.classList.add("d-none");
            resultIdleView.classList.remove("d-none");
        }
    });

    function displayResults(pred, inputs) {
        // Hide Loader, Show Active View
        resultLoadingView.classList.add("d-none");
        resultActiveView.classList.remove("d-none");

        // 1. Update Gauge Circle
        const riskScore = pred.risk_score;
        const progressCircle = document.querySelector(".gauge-progress");
        const radius = progressCircle.r.baseVal.value;
        const circumference = 2 * Math.PI * radius; // 314.16
        
        const offset = circumference - (riskScore / 100) * circumference;
        
        progressCircle.style.strokeDasharray = circumference;
        progressCircle.style.strokeDashoffset = offset;
        
        // Update Gauge colors matching category
        progressCircle.style.stroke = pred.risk_color;
        const valueSpan = document.getElementById("res-risk-percent");
        valueSpan.textContent = `${pred.risk_score}%`;
        valueSpan.style.color = pred.risk_color;

        // 2. Set Status Badge & Stage text
        const categoryBadge = document.getElementById("res-risk-category");
        categoryBadge.textContent = pred.risk_category;
        categoryBadge.style.backgroundColor = `${pred.risk_color}22`; // 13% opacity
        categoryBadge.style.color = pred.risk_color;
        categoryBadge.style.border = `1px solid ${pred.risk_color}44`;

        document.getElementById("res-stage-tag").textContent = `Stage ${pred.stage}`;
        document.getElementById("res-stage-tag").style.color = pred.risk_color;
        document.getElementById("res-stage-desc").textContent = pred.stage_description;

        // 3. Update Probabilities Bars
        const probStage1 = pred.probabilities['Stage 1'];
        const probStage2 = pred.probabilities['Stage 2'];
        const probStage3 = pred.probabilities['Stage 3'];
        const probStage4 = pred.probabilities['Stage 4'];

        document.getElementById("bar-stage1").style.width = `${probStage1}%`;
        document.getElementById("bar-stage2").style.width = `${probStage2}%`;
        document.getElementById("bar-stage3").style.width = `${probStage3}%`;
        document.getElementById("bar-stage4").style.width = `${probStage4}%`;

        document.getElementById("val-stage1").textContent = `${probStage1}%`;
        document.getElementById("val-stage2").textContent = `${probStage2}%`;
        document.getElementById("val-stage3").textContent = `${probStage3}%`;
        document.getElementById("val-stage4").textContent = `${probStage4}%`;

        // 4. Generate Explainer Insights
        generateBiomarkerInsights(inputs);
    }

    function generateBiomarkerInsights(inputs) {
        const insightsList = document.getElementById("res-insights");
        insightsList.innerHTML = ""; // Clear existing

        const listItems = [];

        // Bilirubin check
        const bilirubin = parseFloat(inputs.Bilirubin);
        if (bilirubin > 2.0) {
            listItems.push({
                type: 'warn',
                text: `**Bilirubin is critically elevated (${bilirubin} mg/dL)**. Indicates biliary obstruction, hemolysis, or severe parenchymal liver congestion.`
            });
        } else if (bilirubin > 1.2) {
            listItems.push({
                type: 'warn',
                text: `**Bilirubin is slightly high (${bilirubin} mg/dL)**. Suggests minor biliary congestion or early stage liver stress.`
            });
        } else {
            listItems.push({
                type: 'good',
                text: `Bilirubin levels are normal (${bilirubin} mg/dL).`
            });
        }

        // Albumin check
        const albumin = parseFloat(inputs.Albumin);
        if (albumin < 3.0) {
            listItems.push({
                type: 'warn',
                text: `**Severe hypoalbuminemia (${albumin} g/dL)**. Strongly indicates a decline in liver's synthetic capability, typical of advanced cirrhosis.`
            });
        } else if (albumin < 3.5) {
            listItems.push({
                type: 'warn',
                text: `**Albumin is mildly low (${albumin} g/dL)**. Early indicator of impaired protein synthesis.`
            });
        } else {
            listItems.push({
                type: 'good',
                text: `Albumin levels are healthy (${albumin} g/dL).`
            });
        }

        // Platelets check
        const platelets = parseFloat(inputs.Platelets);
        if (platelets < 150) {
            listItems.push({
                type: 'warn',
                text: `**Thrombocytopenia present (${platelets} k/µL)**. Low platelet count is a major sign of portal hypertension and splenic pooling in liver cirrhosis.`
            });
        } else {
            listItems.push({
                type: 'good',
                text: `Platelets are in normal ranges (${platelets} k/µL).`
            });
        }

        // Prothrombin time check
        const prothrombin = parseFloat(inputs.Prothrombin);
        if (prothrombin > 13.5) {
            listItems.push({
                type: 'warn',
                text: `**Prolonged Prothrombin Time (${prothrombin}s)**. Indicates coagulation factor deficiencies (factors I, II, V, VII, X synthesized by liver).`
            });
        }

        // Physical Symptoms checks
        if (inputs.Ascites === "Y") {
            listItems.push({
                type: 'warn',
                text: `**Ascites is Present**. Accumulation of peritoneal fluid indicates portal hypertension and severe lymphatic leakage.`
            });
        }
        if (inputs.Hepatomegaly === "Y") {
            listItems.push({
                type: 'warn',
                text: `**Hepatomegaly is Present**. Enlarged liver size is common during active cirrhosis inflammation.`
            });
        }

        // Convert listItems to DOM
        listItems.forEach(item => {
            const li = document.createElement("li");
            li.className = item.type;
            
            const icon = document.createElement("i");
            icon.className = item.type === 'warn' 
                ? 'fa-solid fa-triangle-exclamation' 
                : 'fa-solid fa-circle-check';
            
            const textSpan = document.createElement("span");
            // Simple markdown bold formatting
            textSpan.innerHTML = item.text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
            
            li.appendChild(icon);
            li.appendChild(textSpan);
            insightsList.appendChild(li);
        });
    }

    // --- Fetch Model Metrics & Load Charts ---
    async function fetchModelMetrics() {
        try {
            const response = await fetch("/metrics");
            if (!response.ok) throw new Error("Could not fetch model metrics.");
            const data = await response.json();

            // 1. Update Metrics page Accuracy
            const accuracyPercent = (data.accuracy * 100).toFixed(1);
            document.getElementById("metric-accuracy").textContent = `${accuracyPercent}%`;

            // 2. Render Feature Importance Chart
            renderImportanceChart(data.feature_importances);

            // 3. Render Confusion Matrix UI
            renderConfusionMatrix(data.confusion_matrix);

            // 4. Render Dataset page stats
            if (data.dataset_stats && data.dataset_stats.total_patients) {
                const stats = data.dataset_stats;
                document.getElementById("ds-total-patients").textContent = stats.total_patients;
                
                // Pie Chart stage ratios
                renderStagePieChart(stats.stage_distribution);

                // Table stats
                renderBiomarkerTable(stats.feature_stats);
            }

        } catch (error) {
            console.error("Error fetching metrics:", error);
        }
    }

    function renderImportanceChart(importanceData) {
        const ctx = document.getElementById("importanceChart").getContext("2d");
        
        // Take top 10 features
        const topData = importanceData.slice(0, 10);
        const labels = topData.map(item => item.feature);
        const values = topData.map(item => item.importance);

        if (importanceChart) {
            importanceChart.destroy();
        }

        Chart.defaults.color = '#9ca3af';
        Chart.defaults.font.family = 'Inter';

        importanceChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Feature Weight',
                    data: values,
                    backgroundColor: 'rgba(6, 182, 212, 0.65)',
                    borderColor: '#06b6d4',
                    borderWidth: 1,
                    borderRadius: 4,
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: {
                        grid: { color: 'rgba(255, 255, 255, 0.05)' },
                        ticks: { color: '#9ca3af' }
                    },
                    y: {
                        grid: { display: false },
                        ticks: { color: '#f3f4f6', font: { weight: 600 } }
                    }
                }
            }
        });
    }

    function renderStagePieChart(stageDist) {
        const ctx = document.getElementById("stagePieChart").getContext("2d");
        const labels = Object.keys(stageDist);
        const values = Object.values(stageDist);

        if (stagePieChart) {
            stagePieChart.destroy();
        }

        stagePieChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: values,
                    backgroundColor: [
                        'rgba(59, 130, 246, 0.6)',  // Stage 1 - Blue
                        'rgba(139, 92, 246, 0.6)',  // Stage 2 - Purple
                        'rgba(245, 158, 11, 0.6)',  // Stage 3 - Amber
                        'rgba(244, 63, 94, 0.6)'    // Stage 4 - Rose
                    ],
                    borderColor: [
                        '#3b82f6',
                        '#8b5cf6',
                        '#f59e0b',
                        '#f43f5e'
                    ],
                    borderWidth: 1.5
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right',
                        labels: {
                            color: '#f3f4f6',
                            padding: 15,
                            font: { size: 12 }
                        }
                    }
                },
                cutout: '65%'
            }
        });
    }

    function renderConfusionMatrix(matrix) {
        const wrapper = document.getElementById("matrix-wrapper");
        wrapper.innerHTML = ""; // Clear existing

        if (!matrix || matrix.length === 0) return;

        // Calculate row-wise totals to show percentage correctness
        const rowTotals = matrix.map(row => row.reduce((a, b) => a + b, 0));

        // Create headers
        // Top Left Empty corner
        const corner = document.createElement("div");
        corner.className = "matrix-header-cell";
        corner.innerHTML = "Actual \\ Pred";
        wrapper.appendChild(corner);

        for (let i = 1; i <= 4; i++) {
            const h = document.createElement("div");
            h.className = "matrix-header-cell";
            h.textContent = `Stage ${i}`;
            wrapper.appendChild(h);
        }

        // Render rows
        for (let r = 0; r < 4; r++) {
            // Row title
            const rowTitle = document.createElement("div");
            rowTitle.className = "matrix-header-cell";
            rowTitle.textContent = `Stage ${r + 1}`;
            wrapper.appendChild(rowTitle);

            // Row cells
            for (let c = 0; c < 4; c++) {
                const count = matrix[r][c];
                const total = rowTotals[r];
                const percentage = total > 0 ? ((count / total) * 100).toFixed(0) : 0;

                const cell = document.createElement("div");
                cell.className = "matrix-cell";
                if (r === c) cell.classList.add("diagonal");

                const valSpan = document.createElement("span");
                valSpan.className = "val";
                valSpan.textContent = count;

                const percSpan = document.createElement("span");
                percSpan.className = "perc";
                percSpan.textContent = `${percentage}%`;

                cell.appendChild(valSpan);
                cell.appendChild(percSpan);
                wrapper.appendChild(cell);
            }
        }
    }

    function renderBiomarkerTable(featureStats) {
        const tbody = document.querySelector("#biomarker-table tbody");
        tbody.innerHTML = ""; // Clear

        if (!featureStats) return;

        const units = {
            'Age': 'years',
            'Bilirubin': 'mg/dL',
            'Cholesterol': 'mg/dL',
            'Albumin': 'g/dL',
            'Copper': 'µg/day',
            'Alk_Phos': 'U/L',
            'SGOT': 'U/mL',
            'Triglycerides': 'mg/dL',
            'Platelets': 'x10³/µL',
            'Prothrombin': 'seconds'
        };

        Object.keys(featureStats).forEach(key => {
            const stat = featureStats[key];
            const unit = units[key] || '';
            const tr = document.createElement("tr");

            const tdName = document.createElement("td");
            tdName.innerHTML = `<strong>${key}</strong>`;
            
            const tdMedian = document.createElement("td");
            tdMedian.textContent = `${stat.median.toFixed(1)} ${unit}`;

            const tdRange = document.createElement("td");
            tdRange.textContent = `${stat.min.toFixed(1)} - ${stat.max.toFixed(1)} ${unit}`;

            tr.appendChild(tdName);
            tr.appendChild(tdMedian);
            tr.appendChild(tdRange);
            tbody.appendChild(tr);
        });
    }

    // Initialize Page load
    fetchModelMetrics();
});
