const express = require('express');
const bodyParser = require('body-parser');
const { MongoClient } = require('mongodb');
const path = require('path');
const axios = require('axios');
const socketIo = require('socket.io');  // Added for socket.io
const http = require('http');  // Added to handle HTTP server

// MongoDB configuration
const uri = "mongodb+srv://mw759363:YsrDjP2hnfG1SfgF@cluster0.e88kg.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0";
const dbName = "StudentDatabase";

// News API configuration
const NEWS_API_KEY = "3b3f9595bc074694a9501e83a1eaeacb"; 
const NEWS_API_URL = "https://newsapi.org/v2/top-headlines";

// Initialize Express
const app = express();
const server = http.createServer(app);  // Create HTTP server
const io = socketIo(server);  // Initialize socket.io

const port = 5000; // Port for the server

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// MongoDB client
const client = new MongoClient(uri);

async function connectToMongoDB(collectionName) {
  try {
    await client.connect();
    console.log(`Connected to MongoDB Atlas: ${collectionName}`);
    return client.db(dbName).collection(collectionName);
  } catch (error) {
    console.error("Error connecting to MongoDB Atlas:", error.message);
    process.exit(1);
  }
}

// Message Schema (to store chat messages)
async function connectToMessagesMongoDB() {
  return await connectToMongoDB("Messages");
}

// Default route
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'home.html')); 
});

// Student Signup
app.post('/signup', async (req, res) => {
  try {
    const collection = await connectToMongoDB("Students");
    const { name, email, rollNumber, password } = req.body;

    if (!name || !email || !rollNumber || !password) {
      return res.status(400).json({ message: "All fields are required!" });
    }

    const result = await collection.insertOne({ name, email, rollNumber, password });
    res.status(201).json({ message: "Signup successful!", id: result.insertedId });
  } catch (error) {
    console.error("Error during signup:", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// Alumni Signup
app.post('/alumni_signup', async (req, res) => {
  try {
    const collection = await connectToMongoDB("Alumni");
    const { name, email, registerNumber, companyName, position, batch, yearOfPassout, password } = req.body;

    if (!name || !email || !registerNumber || !companyName || !position || !batch || !yearOfPassout || !password) {
      return res.status(400).json({ message: "All fields are required!" });
    }

    const existingAlumni = await collection.findOne({ $or: [{ registerNumber }, { email }] });
    if (existingAlumni) {
      return res.status(409).json({ message: "Alumni with the same register number or email already exists!" });
    }

    const result = await collection.insertOne({ name, email, registerNumber, companyName, position, batch, yearOfPassout, password });
    res.status(201).json({ message: "Alumni signup successful!", id: result.insertedId });
  } catch (error) {
    console.error("Error during alumni signup:", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// Student Login
app.post('/login', async (req, res) => {
  try {
    const collection = await connectToMongoDB("Students");
    const { rollNumber, password } = req.body;

    if (!rollNumber || !password) {
      return res.status(400).json({ message: "Roll Number and Password are required!" });
    }

    const student = await collection.findOne({ rollNumber });
    if (!student) {
      return res.status(404).json({ message: "Student not found!" });
    }

    if (student.password !== password) {
      return res.status(400).json({ message: "Invalid credentials!" });
    }

    res.redirect('/main.html');
  } catch (error) {
    console.error("Error during login:", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// Alumni Login
app.post('/loginalumni', async (req, res) => {
  try {
    const collection = await connectToMongoDB("Alumni");
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and Password are required!" });
    }

    const alumni = await collection.findOne({ email });
    if (!alumni) {
      return res.status(404).json({ message: "Alumni not found!" });
    }

    if (alumni.password !== password) {
      return res.status(400).json({ message: "Invalid credentials!" });
    }

    res.redirect('/main2.html');
  } catch (error) {
    console.error("Error during login:", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// Socket.io connection for chat functionality
io.on('connection', (socket) => {
  console.log('A user connected');

  // Receive a message and store it in the database
  socket.on('sendMessage', async (data) => {
    const { sender, receiver, message } = data;
    try {
      const collection = await connectToMessagesMongoDB();
      await collection.insertOne({ sender, receiver, message, timestamp: new Date() });
      io.emit('messageReceived', { sender, receiver, message, timestamp: new Date() });
    } catch (error) {
      console.error('Error saving message:', error.message);
    }
  });

  // When a user disconnects
  socket.on('disconnect', () => {
    console.log('User disconnected');
  });
});

// Retrieve messages for a specific conversation (for alumni and students)
app.get('/messages', async (req, res) => {
  try {
    const { sender, receiver } = req.query;
    const collection = await connectToMessagesMongoDB();
    const messages = await collection.find({ 
      $or: [
        { sender, receiver },
        { sender: receiver, receiver: sender }
      ]
    }).sort({ timestamp: 1 }).toArray();
    res.json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error.message);
    res.status(500).json({ message: 'Internal Server Error' });
  }
});

const eventCollectionName = "Event";
async function connectToEventMongoDB() {
  await client.connect();
  return client.db(dbName).collection(eventCollectionName);
}

app.get('/events', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/Event.html')); // Student View
});

app.get('/events2', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/Event2.html')); // Alumni View
});

app.get('/api/events', async (req, res) => {
  try {
    const collection = await connectToEventMongoDB();
    const events = await collection.find().toArray();
    res.json(events);
  } catch (error) {
    console.error("Error fetching events:", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

app.post('/api/events', async (req, res) => {
  try {
    const collection = await connectToEventMongoDB();
    const event = req.body;
    await collection.insertOne(event);
    res.status(201).json({ message: "Event added successfully!" });
  } catch (error) {
    console.error("Error adding event:", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
});



// News API Endpoint
app.get('/api/news', async (req, res) => {
  try {
    const { category, country, query } = req.query;

    const params = {
      apiKey: NEWS_API_KEY,
      category: category || 'general',
      country: country || 'india',
      q: query || ''
    };

    const response = await axios.get(NEWS_API_URL, { params });
    res.status(200).json(response.data);
  } catch (error) {
    console.error("Error fetching news:", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
});
app.get('/jobs', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/jobs.html'));
});

app.get('/jobs2', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/jobs2.html'));
});

app.get('/api/jobs', async (req, res) => {
  try {
    const collection = await connectToMongoDB("Jobs");
    const jobs = await collection.find().toArray();
    res.json(jobs);
  } catch (error) {
    console.error("Error fetching jobs:", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

app.post('/api/jobs', async (req, res) => {
  try {
    const collection = await connectToMongoDB("Jobs");
    const job = req.body;
    await collection.insertOne(job);
    res.status(201).json({ message: "Job added successfully!" });
  } catch (error) {
    console.error("Error adding job:", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// Store News entered by Alumni and Students
app.post('/api/news', async (req, res) => {
  try {
    const collection = await connectToMongoDB("News");
    const newsItem = req.body;

    if (!newsItem.title || !newsItem.content || !newsItem.author) {
      return res.status(400).json({ message: "Title, content, and author are required!" });
    }

    await collection.insertOne(newsItem);
    res.status(201).json({ message: "News added successfully!" });
  } catch (error) {
    console.error("Error adding news:", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
});


app.get('/api/recommendations', async (req, res) => {
  try {
      const { domain } = req.query;
      let courses = await Course.find({ domain });

      if (courses.length === 0) {
          courses = [
              { title: "Full Stack Web Development", domain: "Web Development", description: "Learn frontend and backend technologies.", difficulty: "Intermediate", url: "https://example.com/fullstack" },
              { title: "React.js Basics", domain: "Web Development", description: "Get started with React.js.", difficulty: "Beginner", url: "https://example.com/react" }
          ];
      }

      res.status(200).json(courses);
  } catch (error) {
      console.error("Error fetching recommendations:", error.message);
      res.status(500).json({ message: "Internal Server Error" });
  }
});



// Add New Course
app.post('/api/courses', async (req, res) => {
  try {
    const { title, domain, description, difficulty, url } = req.body;

    if (!title || !domain || !description || !difficulty || !url) {
      return res.status(400).json({ message: "All fields are required!" });
    }

    const newCourse = new Course({ title, domain, description, difficulty, url });
    await newCourse.save();

    res.status(201).json({ message: "Course added successfully!" });
  } catch (error) {
    console.error("Error adding course:", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
});
const { spawn } = require('child_process');

app.post('/api/recommend', (req, res) => {
  const course = req.body.course;

  const python = spawn('python3', ['recommend.py', course]);

  let data = '';
  python.stdout.on('data', (chunk) => {
    data += chunk.toString();
  });

  python.on('close', () => {
    res.json({ recommendations: JSON.parse(data) });
  });

  python.stderr.on('data', (err) => {
    console.error(`Python error: ${err}`);
  });
});




// Start the server
server.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
