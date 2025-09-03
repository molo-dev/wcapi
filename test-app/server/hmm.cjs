'use strict'
Object.defineProperty(exports, '__esModule', { value: true })
var express = require('express')
var app = express()
var PORT = 9002
var HOST = '0.0.0.0'
app.use((req, res, next) => {
	console.log(
		''
			.concat(new Date().toISOString(), ' - ')
			.concat(req.method, ' ')
			.concat(req.url),
	)
	next()
})
app.get('/', (req, res) => {
	res.send('Hello from Express!')
})
app.listen(PORT, HOST, () => {
	console.log('Server running on http://'.concat(HOST, ':').concat(PORT))
})
