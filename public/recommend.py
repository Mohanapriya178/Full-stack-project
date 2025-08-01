import pandas as pd # type: ignore
from sklearn.feature_extraction.text import TfidfVectorizer # type: ignore
from sklearn.metrics.pairwise import cosine_similarity # type: ignore
import json

# Sample dataset
df = pd.DataFrame({
    'course_title': ['Data Science Basics', 'Advanced Python for Data', 'Web Development 101', 
                     'Full-stack Web Development', 'Cybersecurity Essentials'],
    'domain': ['Data Science', 'Data Science', 'Web Development', 'Web Development', 'Cybersecurity'],
    'course_description': ['Learn the basics of data science, including Python and SQL.',
                           'Dive deeper into Python for machine learning and data analysis.',
                           'Introduction to web development using HTML, CSS, and JavaScript.',
                           'Learn backend and frontend development with React and Node.js.',
                           'Understand the fundamentals of cybersecurity.'],
    'difficulty': ['Beginner', 'Advanced', 'Beginner', 'Intermediate', 'Beginner']
})

# Vectorize the course descriptions using TF-IDF
tfidf = TfidfVectorizer(stop_words='english')
tfidf_matrix = tfidf.fit_transform(df['course_description'])

# Compute cosine similarity between courses
cosine_sim = cosine_similarity(tfidf_matrix, tfidf_matrix)

# Create a mapping of course titles to indices
indices = pd.Series(df.index, index=df['course_title']).drop_duplicates()
