# Hepatix AI - Liver Cirrhosis Risk Analyzer

Hepatix AI is a clinical support software prototype that analyzes patient demographics and serum biomarkers to predict the risk and histological staging of liver cirrhosis. It uses a **Random Forest Classifier** ensemble model trained on the Mayo Clinic Primary Biliary Cirrhosis (PBC) dataset.

The system is split into:
1. **Machine Learning Pipeline (`train_model.py`)**: Fetches clinical data, cleans features (converting age, resolving typos like `Tryglicerides`, and computing medians for imputation), and trains a balanced Random Forest model.
2. **REST API Backend (`app.py`)**: A Flask web server that handles patient classification requests, applies the preprocessing mappings, runs inference, and delivers statistics/metrics to the front-end.
3. **Clinical Dashboard (`index.html`, `style.css`, `main.js`)**: A premium dark-theme UI featuring glassmorphism elements, animated gauges, interactive Chart.js graphs, and automated patient profile generators.

---

## Key Features
* **Random Forest Staging**: Classifies patient status into four histological stages of liver damage (Stages 1–4) with a weighted balance tuning to handle dataset imbalances.
* **Continuous Cirrhosis Risk Score**: Translates multi-class stage probabilities into a unified **Cirrhosis Risk Percentage (0% to 100%)** representing advanced septal fibrosis (Stage 3) and cirrhosis (Stage 4).
* **Clinical Explainer Insights**: Analyzes the submitted features against healthy reference bounds (e.g. Bilirubin, Albumin, Platelets, Prothrombin Time) and provides immediate explanations of why a patient falls into a risk category.
* **Model Diagnostic Dashboard**: Incorporates interactive Chart.js visualizations to display **Feature Importances**, **Dataset Ratios**, and a **Confusion Matrix** showing actual vs predicted stages in the validation holdout.
* **Frictionless Data Imputation**: Auto-imputes missing clinical values using training cohort medians.

---

## Installation & Setup

Ensure you have Python 3.8+ installed on your system.

### 1. Set Up the Directory
We recommend running this project from its native folder:
`C:\Users\HP\.gemini\antigravity\scratch\liver_cirrhosis_predictor`

### 2. Install Dependencies
Open your command terminal, navigate to the folder, and run:
```bash
pip install -r requirements.txt
```

### 3. Train the Model
Run the training script to download the CSV dataset and compile the pickled Random Forest classifier:
```bash
python train_model.py
```
This will output test accuracies, confusion matrix values, feature importances, and save `random_forest_model.pkl` and `scaler_encoder.pkl` inside the `model/` folder.

### 4. Run the Web Server
Launch the Flask backend:
```bash
python app.py
```
By default, the server runs on `http://127.0.0.1:5000/`.

### 5. Access the Dashboard
Open your web browser and navigate to:
[http://127.0.0.1:5000/](http://127.0.0.1:5000/)

---

## Clinical Parameters Breakdown

* **Age (Years)**: Patient age. Fibrosis risk increases with age due to long-term liver exposure.
* **Sex**: Biological sex. Autoimmune liver conditions (like PBC) have higher prevalence in females.
* **Bilirubin (mg/dL)**: Waste product from red blood cell breakdown. Elevated levels (&gt; 1.2 mg/dL) indicate severe bile flow obstruction (cholestasis) or liver dysfunction.
* **Albumin (g/dL)**: Major protein synthesized by the liver. Low levels (&lt; 3.5 g/dL) indicate impaired synthetic capability.
* **Platelets (10³/µL)**: Cellular elements of blood clotting. Low platelets (&lt; 150) are a critical hallmark of portal hypertension and splenomegaly in cirrhosis.
* **Prothrombin Time (Seconds)**: Time taken for blood to clot. Prolonged clotting time (&gt; 13.5s) highlights a lack of clotting factors, indicating advanced liver disease.
* **Ascites**: Fluid accumulation in the abdomen, a direct complication of portal hypertension.
* **Hepatomegaly**: Enlargement of the liver due to active inflammatory expansion.
* **Spider Angiomas**: Spidery vascular markings on the skin caused by estrogen excess, indicating impaired hepatic hormone metabolism.
* **Peripheral Edema**: Fluid retention in legs/feet, showing circulatory congestion and low oncotic pressure.
