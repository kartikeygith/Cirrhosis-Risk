import os
import numpy as np
import pandas as pd
from flask import Flask, request, jsonify, render_template
import joblib

app = Flask(__name__)

# Paths
MODEL_PATH = os.path.join("model", "random_forest_model.pkl")
PREPROCESSOR_PATH = os.path.join("model", "scaler_encoder.pkl")
DATA_PATH = os.path.join("data", "cirrhosis.csv")

# Load model and preprocessor stats
try:
    rf_model = joblib.load(MODEL_PATH)
    preprocessor = joblib.load(PREPROCESSOR_PATH)
    print("Model and preprocessor loaded successfully.")
except Exception as e:
    rf_model = None
    preprocessor = None
    print(f"Error loading model or preprocessor: {e}. Please ensure train_model.py has run successfully.")

def get_dataset_stats():
    """Calculate summary statistics of the dataset for the dashboard."""
    if not os.path.exists(DATA_PATH):
        return {}
    
    try:
        df = pd.read_csv(DATA_PATH)
        df = df.dropna(subset=['Stage'])
        df['Stage'] = df['Stage'].astype(int)
        df['Age'] = df['Age'] / 365.25
        
        # Numeric stats
        numeric_cols = ['Age', 'Bilirubin', 'Cholesterol', 'Albumin', 'Copper', 'Alk_Phos', 'SGOT', 'Tryglicerides', 'Platelets', 'Prothrombin']
        stats = {}
        for col in numeric_cols:
            display_name = 'Triglycerides' if col == 'Tryglicerides' else col
            stats[display_name] = {
                'mean': float(df[col].mean()),
                'min': float(df[col].min()),
                'max': float(df[col].max()),
                'median': float(df[col].median())
            }
            
        # Class distribution
        stage_counts = df['Stage'].value_counts().sort_index().to_dict()
        stage_dist = {f"Stage {k}": int(v) for k, v in stage_counts.items()}
        
        return {
            'total_patients': len(df),
            'stage_distribution': stage_dist,
            'feature_stats': stats
        }
    except Exception as e:
        print(f"Error reading dataset stats: {e}")
        return {}

@app.route('/')
def home():
    return render_template('index.html')

@app.route('/metrics', methods=['GET'])
def metrics():
    """Return model metrics and feature importances for UI visualization."""
    if preprocessor is None:
        return jsonify({'error': 'Preprocessor not loaded'}), 500
    
    dataset_stats = get_dataset_stats()
    
    response = {
        'accuracy': preprocessor.get('accuracy', 0.0),
        'feature_importances': preprocessor.get('feature_importances', []),
        'confusion_matrix': preprocessor.get('confusion_matrix', []),
        'dataset_stats': dataset_stats
    }
    return jsonify(response)

@app.route('/predict', methods=['POST'])
def predict():
    """Predict Liver Cirrhosis Risk and Stage based on clinical inputs."""
    if rf_model is None or preprocessor is None:
        return jsonify({'error': 'Model or preprocessor not loaded on server.'}), 500
    
    try:
        data = request.get_json(force=True)
        
        # Preprocessing mappings and medians
        medians = preprocessor['medians']
        mappings = preprocessor['mappings']
        
        # 1. Parse and impute numerical features
        # If any feature is missing or empty string, impute with the training median
        inputs = {}
        
        # Numerical
        num_fields = preprocessor['features_num']
        for field in num_fields:
            val = data.get(field)
            if val is None or val == '':
                inputs[field] = medians[field]
            else:
                try:
                    inputs[field] = float(val)
                except ValueError:
                    inputs[field] = medians[field]
                    
        # Categorical
        cat_fields = preprocessor['features_cat']
        for field in cat_fields:
            val = data.get(field)
            if val is None or val == '' or val not in mappings[field]:
                # Map to default (e.g. F for Sex, N for others)
                default_val = 'F' if field == 'Sex' else 'N'
                inputs[field] = mappings[field][default_val]
            else:
                inputs[field] = mappings[field][val]
                
        # 2. Build feature vector matching training columns
        features_ordered = preprocessor['features_num'] + preprocessor['features_cat']
        feature_vector = [inputs[field] for field in features_ordered]
        
        # 3. Model prediction
        probabilities = rf_model.predict_proba([feature_vector])[0]  # Shape (4,)
        predicted_stage = int(rf_model.predict([feature_vector])[0])
        
        # 4. Calculate Cirrhosis Risk Score
        # Stage 3 is advanced fibrosis (50% weight), Stage 4 is cirrhosis (100% weight)
        risk_score = float(probabilities[2] * 50 + probabilities[3] * 100)
        
        # 5. Determine risk category
        if risk_score < 25:
            risk_category = "Low Risk"
            risk_color = "#10b981"  # Emerald Green
        elif risk_score < 60:
            risk_category = "Moderate Risk"
            risk_color = "#f59e0b"  # Amber/Yellow
        else:
            risk_category = "High Risk"
            risk_color = "#ef4444"  # Rose Red
            
        stage_descriptions = {
            1: "Stage 1: Portal Stage (Normal/Mild inflammation, localized to portal areas)",
            2: "Stage 2: Periportal Stage (Mild to moderate fibrosis, expanding into periportal space)",
            3: "Stage 3: Septal Stage (Advanced fibrosis with bridging septae connecting portal and central areas)",
            4: "Stage 4: Cirrhosis Stage (End-stage liver disease with diffuse nodules and architectural distortion)"
        }
        
        return jsonify({
            'prediction': {
                'stage': predicted_stage,
                'stage_description': stage_descriptions.get(predicted_stage, f"Stage {predicted_stage}"),
                'risk_score': round(risk_score, 1),
                'risk_category': risk_category,
                'risk_color': risk_color,
                'probabilities': {
                    'Stage 1': round(float(probabilities[0] * 100), 1),
                    'Stage 2': round(float(probabilities[1] * 100), 1),
                    'Stage 3': round(float(probabilities[2] * 100), 1),
                    'Stage 4': round(float(probabilities[3] * 100), 1),
                }
            },
            'inputs_used': {
                col: inputs[col] for col in features_ordered
            }
        })
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({'error': f"Prediction failed: {str(e)}"}), 400

if __name__ == '__main__':
    # Running locally on port 5000
    app.run(debug=True, host='0.0.0.0', port=5000)
