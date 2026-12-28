import { vec, type Point } from '@/physics/model'

export const arrowSteps: Record<string, Point> = {
  ArrowLeft: vec(-1, 0),
  ArrowRight: vec(1, 0),
  ArrowDown: vec(0, -1),
  ArrowUp: vec(0, 1),
}
