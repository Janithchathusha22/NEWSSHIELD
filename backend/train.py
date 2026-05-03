import pandas as pd
import numpy as np
import tensorflow as tf
import pickle
import os
from tensorflow.keras.preprocessing.text import Tokenizer
from tensorflow.keras.preprocessing.sequence import pad_sequences
from sklearn.model_selection import train_test_split
from utils import clean_text

# 1. Data Loading
print("📂 Loading data...")
path = r"D:\newsagent\backend\data\WELFake_Dataset.csv"
df = pd.read_csv(path)

df.dropna(subset=['text', 'label'], inplace=True)

# 2. Text Cleaning
print("🧹 Cleaning text data...")
df['text'] = df['text'].apply(clean_text)

# 3. Tokenization & Padding
print("🔤 Tokenizing and Padding...")
max_words = 10000
max_len = 300
tokenizer = Tokenizer(num_words=max_words)
tokenizer.fit_on_texts(df['text'])

sequences = tokenizer.texts_to_sequences(df['text'])
X = pad_sequences(sequences, maxlen=max_len)
y = df['label'].values

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# 4. Bi-LSTM Architecture
print("🧠 Building Bi-LSTM Model...")
model = tf.keras.Sequential([
    tf.keras.layers.Embedding(max_words, 128, input_length=max_len),
    tf.keras.layers.Bidirectional(tf.keras.layers.LSTM(64, return_sequences=False)),
    tf.keras.layers.Dropout(0.5),
    tf.keras.layers.Dense(32, activation='relu'),
    tf.keras.layers.Dense(1, activation='sigmoid')
])

model.compile(optimizer='adam', loss='binary_crossentropy', metrics=['accuracy'])

# 5. Training with Early Stopping
print("🏋️ Starting training (Max 10 Epochs)...")

# EarlyStopping - val_loss එක අඩු වෙන එක නැවතුනොත් epochs 10ට කලින් training එක නවත්තනවා
early_stop = tf.keras.callbacks.EarlyStopping(
    monitor='val_loss', 
    patience=2, 
    restore_best_weights=True
)

model.fit(
    X_train, y_train, 
    epochs=10, 
    batch_size=64, 
    validation_data=(X_test, y_test),
    callbacks=[early_stop]
)

# 6. Saving Artifacts
print("💾 Saving Model and Tokenizer...")
os.makedirs('model', exist_ok=True) 

model.save('model/saved_model.h5')
with open('model/tokenizer.pickle', 'wb') as handle:
    pickle.dump(tokenizer, handle, protocol=pickle.HIGHEST_PROTOCOL)

print("✅ DONE! Model and Tokenizer saved successfully!")