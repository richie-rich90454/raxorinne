# Drivetrain

Each car has a torque curve, idle speed, redline, gear ratios, final drive, driven axle layout, and brake torque. Engine speed follows driven wheel speed through the selected ratio; engine torque then reaches the driven wheels and is limited by tire traction. Boost raises delivered torque while charge lasts. Engine damage reduces output.

Automatic mode shifts from engine speed. Manual mode uses E and Q or the configured gamepad buttons. V requests reverse. A direction change waits for the vehicle to slow below 0.65 m/s; manual gear controls can also select reverse from first. Brakes reduce vehicle speed independently of gear selection. Reverse lights and the rear-facing camera behavior follow the selected gear.

The model omits clutch dynamics. Gear changes briefly cut engine torque, and driven-wheel torque splits evenly without differential action. Gear ratios, engine braking, and thermal behavior are simplified. The checks cover forward acceleration and shifts, reverse motion, stopping before direction changes, and boost drain.
