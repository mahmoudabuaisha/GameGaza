import type { TrailerSpec, VehicleSpec } from '../vehicles/physics';
export const VEHICLES: Record<'pickup', VehicleSpec> = {
  pickup: { wheelbase: 3.05, hitch: 1.35, front: 3.95, rear: 1.2, width: 1.86, mass: 1650, engine: 7400, maxSpeed: 15.5, maxSteer: 0.62, brake: 6.4, grip: 5.2, stability: 1 },
};
export const TRAILERS: Record<'open', TrailerSpec> = {
  open: { length: 2.95, front: 1.75, rear: 1.6, width: 1.95, mass: 380, maxAngle: 1.12 },
};
