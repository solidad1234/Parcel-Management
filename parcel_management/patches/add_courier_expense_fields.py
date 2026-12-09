# Copyright (c) 2026, Solidad Kimeu and contributors
# Adds for_courier_services checkbox to Purchase Order, Purchase Invoice, Journal Entry

import frappe
from frappe.custom.doctype.custom_field.custom_field import create_custom_fields


def execute():
	create_custom_fields({
		"Purchase Order": [
			{
				"fieldname": "for_courier_services",
				"fieldtype": "Check",
				"label": "For Courier Services",
				"insert_after": "remarks",
				"default": "0",
				"is_system_generated": 0,
				"description": "Tick if this purchase order is a courier/parcel operations expense.",
			}
		],
		"Purchase Invoice": [
			{
				"fieldname": "for_courier_services",
				"fieldtype": "Check",
				"label": "For Courier Services",
				"insert_after": "remarks",
				"default": "0",
				"is_system_generated": 0,
				"description": "Tick if this purchase invoice is a courier/parcel operations expense. Auto-set when created from a tagged Purchase Order.",
			}
		],
		"Journal Entry": [
			{
				"fieldname": "for_courier_services",
				"fieldtype": "Check",
				"label": "For Courier Services",
				"insert_after": "user_remark",
				"default": "0",
				"is_system_generated": 0,
				"description": "Tick if this journal entry records a courier/parcel operations expense.",
			}
		],
	})
