import { describe, expect, it } from 'vitest'
import { ENGINE_NAME } from '../src/engine'

// Phase 1 smoke test: only checks that the test runner can import the engine.
// Physics tests start in Phase 3.
describe('toolchain', () => {
  it('imports the engine without React or DOM', () => {
    expect(ENGINE_NAME).toBe('thi-engine')
  })
})
