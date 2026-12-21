import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DotGrid } from '../ui/DotGrid'

function createMockWebGL2Context() {
  const uniformCalls: Array<{ name: string; args: unknown[] }> = []
  const locations = new Map<object, string>()
  let nextId = 1

  const gl = {
    VERTEX_SHADER: 0x8b31,
    FRAGMENT_SHADER: 0x8b30,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS: 0x8b82,
    ARRAY_BUFFER: 0x8892,
    STATIC_DRAW: 0x88e4,
    DYNAMIC_DRAW: 0x88e8,
    FLOAT: 0x1406,
    COLOR_BUFFER_BIT: 0x4000,
    BLEND: 0x0be2,
    ONE: 1,
    ONE_MINUS_SRC_ALPHA: 0x0303,
    TRIANGLE_STRIP: 0x0005,

    createShader: vi.fn(() => ({ id: nextId++ })),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    getShaderParameter: vi.fn(() => true),
    deleteShader: vi.fn(),

    createProgram: vi.fn(() => ({ id: nextId++ })),
    attachShader: vi.fn(),
    linkProgram: vi.fn(),
    detachShader: vi.fn(),
    getProgramParameter: vi.fn(() => true),
    deleteProgram: vi.fn(),
    useProgram: vi.fn(),

    getUniformLocation: vi.fn((_program: unknown, name: string) => {
      const loc = { name }
      locations.set(loc, name)
      return loc
    }),
    uniform1f: vi.fn((loc: { name: string }, val: number) => {
      uniformCalls.push({ name: loc.name, args: [val] })
    }),
    uniform1i: vi.fn((loc: { name: string }, val: number) => {
      uniformCalls.push({ name: loc.name, args: [val] })
    }),
    uniform2f: vi.fn((loc: { name: string }, x: number, y: number) => {
      uniformCalls.push({ name: loc.name, args: [x, y] })
    }),
    uniform3f: vi.fn((loc: { name: string }, r: number, g: number, b: number) => {
      uniformCalls.push({ name: loc.name, args: [r, g, b] })
    }),

    createVertexArray: vi.fn(() => ({ id: nextId++ })),
    bindVertexArray: vi.fn(),
    deleteVertexArray: vi.fn(),
    createBuffer: vi.fn(() => ({ id: nextId++ })),
    bindBuffer: vi.fn(),
    bufferData: vi.fn(),
    bufferSubData: vi.fn(),
    deleteBuffer: vi.fn(),
    enableVertexAttribArray: vi.fn(),
    vertexAttribPointer: vi.fn(),
    vertexAttribDivisor: vi.fn(),

    viewport: vi.fn(),
    clearColor: vi.fn(),
    clear: vi.fn(),
    enable: vi.fn(),
    blendFunc: vi.fn(),
    drawArraysInstanced: vi.fn(),
  }

  return { gl, uniformCalls }
}

describe('DotGrid', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders container and canvas with aria-hidden and gracefully handles missing WebGL2', () => {
    const { container } = render(<DotGrid className="custom-grid" style={{ height: '320px' }} />)

    const wrapper = container.querySelector('.dot-grid')
    const canvas = container.querySelector('canvas.dot-grid__canvas')

    expect(wrapper).toBeInTheDocument()
    expect(wrapper).toHaveAttribute('aria-hidden', 'true')
    expect(wrapper).toHaveClass('dot-grid', 'custom-grid')
    expect(wrapper).toHaveStyle({ height: '320px' })
    expect(canvas).toBeInTheDocument()
  })

  it('initializes WebGL2 uniforms with configured colors and cleans up resources on unmount', () => {
    const { gl, uniformCalls } = createMockWebGL2Context()

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((contextId: string) => {
      if (contextId === 'webgl2') {
        return gl as unknown as WebGL2RenderingContext
      }
      return null
    })

    const { unmount } = render(
      <DotGrid
        baseColor="#343942"
        activeColor="#a4b7ff"
        shape="square"
        dotSize={6}
        gap={20}
        fade={0.35}
        opacity={0.55}
        intro={false}
      />,
    )

    expect(gl.createProgram).toHaveBeenCalledTimes(1)
    expect(gl.linkProgram).toHaveBeenCalledTimes(1)
    expect(gl.drawArraysInstanced).toHaveBeenCalled()

    const baseCall = [...uniformCalls].reverse().find((c) => c.name === 'uBase')
    const activeCall = [...uniformCalls].reverse().find((c) => c.name === 'uActive')
    const shapeCall = [...uniformCalls].reverse().find((c) => c.name === 'uShape')
    const sizeCall = [...uniformCalls].reverse().find((c) => c.name === 'uSize')

    expect(baseCall?.args[0]).toBeCloseTo(0x34 / 255, 3)
    expect(baseCall?.args[1]).toBeCloseTo(0x39 / 255, 3)
    expect(baseCall?.args[2]).toBeCloseTo(0x42 / 255, 3)

    expect(activeCall?.args[0]).toBeCloseTo(0xa4 / 255, 3)
    expect(activeCall?.args[1]).toBeCloseTo(0xb7 / 255, 3)
    expect(activeCall?.args[2]).toBeCloseTo(1, 3)

    expect(shapeCall?.args).toEqual([1])
    expect(sizeCall?.args).toEqual([6])

    unmount()

    expect(gl.deleteBuffer).toHaveBeenCalledTimes(2)
    expect(gl.deleteVertexArray).toHaveBeenCalledTimes(1)
    expect(gl.deleteProgram).toHaveBeenCalledTimes(1)
  })
})
