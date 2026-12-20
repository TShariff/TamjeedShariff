# 🧪 Projects

## SPARROW Rover (CSA Capstone, York ENG 4000, Team 35) _(Sept 2026 - Present)_
- Software lead on a team building SPARROW, a 1/10-scale ROS 2 Ackermann rover and lunar south-pole testbed for the Canadian Space Agency; I also help the other subteams
- **Live demo:** [open the SPARROW route planner](#/sparrow-planner). It runs my C++17 planner in your browser (compiled to WebAssembly) on real NASA lunar south-pole terrain. Source: [Sparrow-Rover/Sparrow-Traversal](https://github.com/Sparrow-Rover/Sparrow-Traversal)
- **Traversal planner:** designed and implemented a header-only C++17 space-time A* planner over a 2D grid plus time, so routes wait out moving shadows and respect rover limits. Slope limits are hard blocked edges and the battery is a hard floor (never a cost term), and the same input always gives the same route
- 16-connected cost model with Fastest and Safest profiles, geofence and keep-out checks, fillet smoothing, curvature checks against the minimum turn radius, and time-varying sunlight constraints (36 shadow masks, 360 time slots)
- When a plan fails on real terrain it returns the cause (unreachable, slope-blocked, battery-infeasible, search-limit) instead of a bare "no path"
- **Performance:** a growable search workspace cut failed sunlight-enabled legs from 9 of 24 to 3 of 24 on real terrain; 8 km legs plan in about 4.5 s on average on a laptop (to be re-measured on the Orin Nano); threaded leg-pair planning cut a 6-waypoint visiting-order optimisation from 5.3 s to 1.8 s on 8 cores
- **Route optimisation:** Held-Karp dynamic programming (up to 9 waypoints) finds the fastest visiting order, with per-leg battery, energy and time estimates (placeholder values until measured)
- **Ground-control app (Qt 6, QML, C++):** cross-platform app with an interactive map, waypoint placement, route playback and live background planning. Memory-maps a 6.4 GB, 40,000 x 40,000-cell elevation grid with a multi-resolution pyramid, a custom hillshade/elevation/slope renderer, charts, and one-click PDF, CSV or JSON export
- **Data pipeline:** Python tool that streams GeoTIFFs into compact binary grids so the C++ code has no GDAL dependency
- **Safety-first design:** stop and safing stay in Teensy firmware, while Nav2 and the UI only request motion. Currently implementing the Nav2 planner plugin
- Contributed to architecture decisions (two-battery power split, wireless e-stop concept, Teensy/Jetson split), and to the Concept of Operations: a 9-mode operating state machine, requirements tracking (still in progress), and weighted trade studies, owning the software and electronics trade study
- 75 GoogleTest unit tests for the planner and 29 automated app tests
- C++17, ROS 2, Python, Qt 6/QML, GoogleTest, Gazebo

## SHARK: Stowable Robotic Arm for SPARROW (ESSE 4000)
- Working with Sarthak Sahai on a stowable robotic arm for SPARROW: design, prototyping and inverse kinematics, contributing the software side

## [Fritz EV Online Store](https://eecs-4413.vercel.app) 🔗 _(EECS 4413, Sept - Dec 2026)_
- Live EV marketplace delivered by a 4-person Scrum team covering all 20 use cases
- Built the vehicle catalogue (filter, sort, compare up to 4, configurator), loan and fuel-savings calculators, and a weighted-scoring recommendation engine (rule-based, not ML)
- Implemented Spring Boot REST services backed by PostgreSQL with database-side filtering and sorting, React pages, and JUnit catalogue tests; deployed on Vercel, Render and Supabase
- Built the LLM adapter for the Claude API chatbot, with a stub fallback
- React, Spring Boot, PostgreSQL, REST APIs

## Multiplayer Card Game Platform
- Architected a fault-tolerant Java microservices backend supporting 10+ concurrent players per server, with horizontal scaling across multiple instances
- Built a React frontend with real-time state synchronization and a distributed AWS data layer for persistent player state, game configurations and session management
- React, JavaScript, Java, Node.js, AWS, Microservices

## [portfolio website](http://TamjeedShariff.tech/) 🔗
- This is my portfolio website
- A vscode inspired portfolio project
- Responsive Web Design 
- React, TypeScript

## [TheStarvingStudent](https://the-starving-student.vercel.app) 🔗
- A NewHack 2022 (Hackathon) project where the user can find food options near the University of Toronto St.George including food trucks and cafeteria options. A google maps API is used to show the user the locations of set restaurants.
- Python JSON, HTML, React (Chakra Framework), JavaScript, CSS, Google Maps API

## [ImHungryButBroke](http://imhungrybutbroke.tech/) 🔗
- A simple website that allows users to search for food items within their budget. Created During Hack The Valley 7 (Hackathon)
-  Python JSON, HTML, React (MUI Framework), JavaScript, CSS


