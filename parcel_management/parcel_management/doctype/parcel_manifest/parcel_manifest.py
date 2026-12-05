# Copyright (c) 2026, Solidad Kimeu and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import now_datetime


class ParcelManifest(Document):

	def validate(self):
		self._validate_stops()
		self._validate_parcels_in_stops()
		self._validate_no_duplicate_parcels()

	def on_submit(self):
		# Submission only locks the document. Dispatch is an explicit user action.
		pass

	def on_cancel(self):
		"""Revert dispatched/in-transit parcels back to Received."""
		for row in self.parcels:
			parcel = frappe.get_doc("Parcel", row.parcel)
			if parcel.status in ("Dispatched", "In Transit"):
				parcel.db_set("status", "Received")

	# ------------------------------------------------------------------
	# Validations
	# ------------------------------------------------------------------

	def _validate_stops(self):
		if not self.stops:
			frappe.throw(_("At least one stop must be added to the manifest."))

		orders = [s.stop_order for s in self.stops]
		if len(orders) != len(set(orders)):
			frappe.throw(_("Stop numbers must be unique."))

		branches = [s.branch for s in self.stops]
		if len(branches) != len(set(branches)):
			frappe.throw(_("Each branch can appear only once in the stops list."))

	def _validate_parcels_in_stops(self):
		"""Every parcel's destination_branch must exist in the stops list."""
		stop_branches = {s.branch for s in self.stops}
		for row in self.parcels:
			dest = frappe.db.get_value("Parcel", row.parcel, "destination_branch")
			if dest not in stop_branches:
				frappe.throw(
					_("Parcel {0} has destination branch '{1}' which is not in the manifest stops.").format(
						row.parcel, dest
					)
				)

	def _validate_no_duplicate_parcels(self):
		seen = set()
		for row in self.parcels:
			if row.parcel in seen:
				frappe.throw(_("Parcel {0} is listed more than once in this manifest.").format(row.parcel))
			seen.add(row.parcel)


# ------------------------------------------------------------------
# Whitelisted API functions (module-level, called via full dotted path)
# ------------------------------------------------------------------

@frappe.whitelist()
def dispatch_manifest(manifest_name):
	"""
	Explicitly dispatches a submitted manifest.
	Sets manifest status to Dispatched and all Received parcels to Dispatched.
	"""
	doc = frappe.get_doc("Parcel Manifest", manifest_name)
	if doc.docstatus != 1:
		frappe.throw(_("Manifest must be submitted before dispatching."))
	if doc.status != "Draft":
		frappe.throw(_("Manifest is already {0}.").format(doc.status))

	doc.db_set("status", "Dispatched")

	for row in doc.parcels:
		parcel = frappe.get_doc("Parcel", row.parcel)
		if parcel.status == "Received":
			parcel.db_set("status", "Dispatched")

	return {"status": "Dispatched"}


@frappe.whitelist()
def update_arrival_at_branch(manifest_name, branch):
	"""
	Branch staff confirms vehicle arrived at their stop.
	Stamps actual_arrival, advances manifest status, and sets matching
	parcels to 'Arrived at Destination'.
	"""
	doc = frappe.get_doc("Parcel Manifest", manifest_name)
	if doc.docstatus != 1:
		frappe.throw(_("Manifest must be submitted before updating arrival status."))

	stop_row = next((s for s in doc.stops if s.branch == branch), None)
	if not stop_row:
		frappe.throw(_("Branch '{0}' is not in this manifest's stops.").format(branch))
	if stop_row.status == "Arrived":
		frappe.throw(_("Arrival at '{0}' has already been confirmed.").format(branch))

	frappe.db.set_value(
		"Parcel Manifest Stop",
		stop_row.name,
		{"actual_arrival": now_datetime(), "status": "Arrived"},
	)

	doc.reload()
	all_done = all(s.status in ("Arrived", "Departed") for s in doc.stops)
	if all_done:
		doc.db_set("status", "Arrived")
		doc.db_set("arrival_time", now_datetime())
	else:
		doc.db_set("status", "In Transit")

	updated = []
	for row in doc.parcels:
		dest = frappe.db.get_value("Parcel", row.parcel, "destination_branch")
		if dest == branch:
			parcel_doc = frappe.get_doc("Parcel", row.parcel)
			if parcel_doc.status in ("Dispatched", "In Transit"):
				parcel_doc.db_set("status", "Arrived at Destination")
				updated.append(row.parcel)

	return {"updated_parcels": updated, "count": len(updated)}


@frappe.whitelist()
def mark_ready_for_pickup(manifest_name, branch):
	"""
	Sets all 'Arrived at Destination' parcels at the given branch to 'Ready for Pickup'.
	"""
	doc = frappe.get_doc("Parcel Manifest", manifest_name)
	if doc.docstatus != 1:
		frappe.throw(_("Manifest must be submitted."))

	updated = []
	for row in doc.parcels:
		parcel_doc = frappe.get_doc("Parcel", row.parcel)
		if parcel_doc.destination_branch == branch and parcel_doc.status == "Arrived at Destination":
			parcel_doc.db_set("status", "Ready for Pickup")
			updated.append(row.parcel)

	return {"updated_parcels": updated, "count": len(updated)}
