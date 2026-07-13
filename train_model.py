import os
import urllib.request
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
import joblib

# Constants
DATA_DIR = "data"
MODEL_DIR = "model"
DATA_URL = "https://raw.githubusercontent.com/SayamAlt/Liver-Cirrhosis-Stage-Prediction/main/cirrhosis.csv"
DATA_PATH = os.path.join(DATA_DIR, "cirrhosis.csv")
MODEL_PATH = os.path.join(MODEL_DIR, "random_forest_model.pkl")
PREPROCESSOR_PATH = os.path.join(MODEL_DIR, "scaler_encoder.pkl")

# Ensure directories exist
os.makedirs(DATA_DIR, exist_ok=True)
os.makedirs(MODEL_DIR, exist_ok=True)

def download_dataset():
    """Download the Mayo Clinic Cirrhosis dataset if it doesn't exist locally."""
    if not os.path.exists(DATA_PATH):
        print(f"Downloading dataset from {DATA_URL}...")
        headers = {'User-Agent': 'Mozilla/5.0'}
        req = urllib.request.Request(DATA_URL, headers=headers)
        with urllib.request.urlopen(req) as response:
            data = response.read()
        with open(DATA_PATH, "wb") as f:
            f.write(data)
        print("Download complete.")
    else:
        print("Dataset already exists locally.")

def preprocess_data():
    """Load, clean, and preprocess the dataset for training."""
    df = pd.read_csv(DATA_PATH)
    
    # Rename Tryglicerides to Triglycerides if present (Mayo dataset spelling)
    if 'Tryglicerides' in df.columns:
        df = df.rename(columns={'Tryglicerides': 'Triglycerides'})
    
    # Drop rows where target variable 'Stage' is missing
    df = df.dropna(subset=['Stage'])
    
    # Convert 'Stage' to integer (1, 2, 3, 4)
    df['Stage'] = df['Stage'].astype(int)
    
    # Convert 'Age' from days to years
    df['Age'] = df['Age'] / 365.25
    
    # Features we want to use (excluding outcome variables ID, N_Days, Status, and Drug since drug is treatment, not diagnostic)
    # Wait, we can include Drug if we want, but usually it's a diagnostic tool, so we stick to clinical/demographic markers.
    features_num = ['Age', 'Bilirubin', 'Cholesterol', 'Albumin', 'Copper', 'Alk_Phos', 'SGOT', 'Triglycerides', 'Platelets', 'Prothrombin']
    features_cat = ['Sex', 'Ascites', 'Hepatomegaly', 'Spiders', 'Edema']
    
    # 1. Fill missing values for numerical columns (using median)
    medians = {}
    for col in features_num:
        median_val = df[col].median()
        df[col] = df[col].fillna(median_val)
        medians[col] = median_val
        
    # 2. Fill and encode categorical features
    # Sex: F -> 0, M -> 1
    df['Sex'] = df['Sex'].fillna('F').map({'F': 0, 'M': 1})
    
    # Ascites: N -> 0, Y -> 1
    df['Ascites'] = df['Ascites'].fillna('N').map({'N': 0, 'Y': 1})
    
    # Hepatomegaly: N -> 0, Y -> 1
    df['Hepatomegaly'] = df['Hepatomegaly'].fillna('N').map({'N': 0, 'Y': 1})
    
    # Spiders: N -> 0, Y -> 1
    df['Spiders'] = df['Spiders'].fillna('N').map({'N': 0, 'Y': 1})
    
    # Edema: N -> 0, S -> 1, Y -> 2 (N: no edema, S: edema resolved by diuretics, Y: edema unresolved)
    df['Edema'] = df['Edema'].fillna('N').map({'N': 0, 'S': 1, 'Y': 2})
    
    # Save preprocessor stats (medians, categorical encodings, etc.)
    preprocessor = {
        'medians': medians,
        'features_num': features_num,
        'features_cat': features_cat,
        'mappings': {
            'Sex': {'F': 0, 'M': 1},
            'Ascites': {'N': 0, 'Y': 1},
            'Hepatomegaly': {'N': 0, 'Y': 1},
            'Spiders': {'N': 0, 'Y': 1},
            'Edema': {'N': 0, 'S': 1, 'Y': 2}
        }
    }
    
    X = df[features_num + features_cat]
    y = df['Stage']
    
    return X, y, preprocessor

def train_model():
    """Train the Random Forest model and save it."""
    download_dataset()
    X, y, preprocessor = preprocess_data()
    
    print("\nDataset Info:")
    print(f"Total instances: {len(X)}")
    print(f"Feature columns: {X.columns.tolist()}")
    print("\nClass distribution (Stages 1-4):")
    print(y.value_counts().sort_index())
    
    # Split into train and test sets (stratified to maintain stage ratios)
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    
    # Train Random Forest Classifier
    # Tuning parameters to be robust and prevent overfitting
    rf = RandomForestClassifier(
        n_estimators=150,
        max_depth=8,
        min_samples_split=5,
        min_samples_leaf=2,
        class_weight='balanced',
        random_state=42
    )
    
    rf.fit(X_train, y_train)
    
    # Evaluate model
    y_pred = rf.predict(X_test)
    accuracy = accuracy_score(y_test, y_pred)
    print(f"\nTest Set Accuracy: {accuracy:.4f}")
    print("\nClassification Report:")
    print(classification_report(y_test, y_pred, target_names=[f"Stage {i}" for i in range(1, 5)]))
    
    # Feature Importances
    importances = rf.feature_importances_
    indices = np.argsort(importances)[::-1]
    feature_names = X.columns
    
    print("\nFeature Importances:")
    feature_importance_list = []
    for f in range(X.shape[1]):
        name = feature_names[indices[f]]
        imp = importances[indices[f]]
        print(f"{f + 1}. {name}: {imp:.4f}")
        feature_importance_list.append({"feature": name, "importance": float(imp)})
        
    preprocessor['feature_importances'] = feature_importance_list
    
    # Calculate confusion matrix for frontend metrics
    cm = confusion_matrix(y_test, y_pred)
    # Convert matrix to list of lists for JSON serialization
    preprocessor['confusion_matrix'] = cm.tolist()
    preprocessor['accuracy'] = float(accuracy)
    
    # Save model and preprocessor
    joblib.dump(rf, MODEL_PATH)
    joblib.dump(preprocessor, PREPROCESSOR_PATH)
    print(f"\nModel saved to {MODEL_PATH}")
    print(f"Preprocessor saved to {PREPROCESSOR_PATH}")

if __name__ == "__main__":
    train_model()
