# Drivetrain

Each car has a torque curve, idle speed, redline, gear ratios, final drive, driven axle layout, and brake torque. Engine speed follows driven wheel speed through the selected ratio; engine torque then reaches the driven wheels and is limited by tire traction. Boost raises delivered torque while charge lasts. Engine damage reduces output.

Automatic mode shifts from engine speed. Manual mode uses E and Q or the configured gamepad buttons. R selects reverse; R again returns to drive. A direction change waits until the car is under 1.4 m/s, then uses a short 0.06-second torque interruption. Reverse uses first-gear ratio and reaches useful backing speed promptly. The speedometer marks R and REVERSE, the rear lights turn on, and the camera faces behind the car. T recovers the vehicle.

The model omits clutch dynamics. Gear changes briefly cut engine torque, and driven-wheel torque splits evenly without differential action. Gear ratios, engine braking, and thermal behavior are simplified. The checks cover forward acceleration and shifts, reverse motion, stopping before direction changes, and boost drain.
