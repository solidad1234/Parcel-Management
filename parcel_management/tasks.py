# Copyright (c) 2026, Solidad Kimeu and contributors
# For license information, please see license.txt

import frappe
from frappe.utils import add_days, today


def mark_unclaimed_parcels():
	"""
	Daily cron: find parcels that have been in 'Ready for Pickup' for longer
	than the configured threshold and set them to 'Unclaimed'.
	"""
	settings = frappe.get_single("Parcel Settings")
	days = settings.unclaimed_after_days or 14

	cutoff_date = add_days(today(), -days)

	parcels = frappe.db.get_all(
		"Parcel",
		filters={
			"status": "Ready for Pickup",
			"docstatus": 1,
			"modified": ["<=", cutoff_date],
		},
		pluck="name",
	)

	for name in parcels:
		frappe.db.set_value("Parcel", name, "status", "Unclaimed")

	if parcels:
		frappe.logger().info(
			f"[Parcel Management] Marked {len(parcels)} parcel(s) as Unclaimed "
			f"(threshold: {days} days)."
		)
