import { defineWorkspace } from 'bunup'

export default defineWorkspace([
	{
		name: 'wacapi',
		root: 'packages/wacapi',
		config: {
			entry: ['src/index.ts'],
			format: ['esm', 'cjs'],
		},
	},
])
