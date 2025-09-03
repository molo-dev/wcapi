import express = require('express')

const app = express()
const PORT = 9002
const HOST = '0.0.0.0'

app.use((req, res, next) => {
	console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`)
	next()
})

app.get('/', (req, res) => {
	res.send('Hello from Express!')
})

app.listen(PORT, HOST, () => {
	console.log(`Server running on http://${HOST}:${PORT}`)
})
