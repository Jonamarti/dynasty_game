# #234: optional room-entry experiment

Initial draft #240 required physical room entry for shelter, matching the
sleep rule. It removed the local doorway bug and the millers matrix's
cold-shelter blocker, while the full matrix moved from 3 to 18 blocking
items. It is not a production-ready default. Do not waive the gate.
Only lab callers can enable the room check per World. The default must keep
full matrix and save behavior; a loaded World must explicitly opt in again.
This preserves repeatable offline experiments without changing any settings,
pins, other verbs, geometry or costs. The paired CI compares six exact
unmodified scenarios (160 ticks) against the previous #239 artifact, including
the dry and doorway controls and the two reproducible positive cases.
