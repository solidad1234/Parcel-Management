# Copyright (c) 2026, Solidad Kimeu and contributors
# For license information, please see license.txt

"""
Hooks into Purchase Invoice to auto-propagate for_courier_services
from linked Purchase Orders.

Logic:
  - On before_save: if any item row links to a PO that has for_courier_services=1,
    set the PI header field to 1.
  - If the PI already has the flag set manually by the user, leave it alone.
"""

import frappe


def before_save(doc, method=None):
	# Already ticked — respect the user's choice
	if doc.get("for_courier_services"):
		return

	# Collect unique PO names from items
	po_names = {
		row.purchase_order
		for row in (doc.items or [])
		if row.get("purchase_order")
	}

	if not po_names:
		return

	# Check if any linked PO has the flag set
	tagged = frappe.db.get_value(
		"Purchase Order",
		{"name": ["in", list(po_names)], "for_courier_services": 1},
		"name",
	)

	if tagged:
		doc.for_courier_services = 1
