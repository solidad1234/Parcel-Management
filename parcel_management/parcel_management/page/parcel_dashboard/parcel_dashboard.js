// Copyright (c) 2026, Solidad Kimeu and contributors
// For license information, please see license.txt

const DASHBOARD_API = "parcel_management.parcel_management.page.parcel_dashboard.parcel_dashboard";

frappe.pages["parcel-dashboard"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({
		parent: wrapper,
		title: __("Parcel Dashboard"),
		single_column: true,
	});

	// Inject the HTML structure directly into the page body
	page.main.html(`
		<div class="parcel-dashboard container-fluid py-3">

			<div class="d-flex justify-content-between align-items-center mb-4">
				<h4 class="mb-0">${__("Parcel Dashboard")}</h4>
				<div>
					<button class="btn btn-sm btn-default" id="refresh-dashboard">
						${__("↻ Refresh")}
					</button>
					<span class="text-muted small ml-2" id="last-updated"></span>
				</div>
			</div>

			<!-- Status KPI cards -->
			<div class="row" id="status-cards"></div>

			<!-- Uninvoiced alert card -->
			<div class="row mt-2" id="uninvoiced-row"></div>

			<!-- Revenue + Invoice + Payment Mode -->
			<div class="row mt-3">
				<div class="col-md-4 mb-3">
					<div class="card h-100">
						<div class="card-header"><b>${__("Revenue (KES)")}</b></div>
						<div class="card-body" id="revenue-summary"></div>
					</div>
				</div>
				<div class="col-md-4 mb-3">
					<div class="card h-100">
						<div class="card-header"><b>${__("Invoice Status")}</b></div>
						<div class="card-body" id="invoice-summary"></div>
					</div>
				</div>
				<div class="col-md-4 mb-3">
					<div class="card h-100">
						<div class="card-header"><b>${__("Payment Mode Split")}</b></div>
						<div class="card-body" id="payment-mode-summary"></div>
					</div>
				</div>
			</div>

			<!-- Profitability -->
			<div class="row mt-1">
				<div class="col-md-4 mb-3">
					<div class="card h-100" style="border-top:4px solid #2ecc71">
						<div class="card-header"><b>💰 ${__("Revenue (KES)")}</b></div>
						<div class="card-body" id="profit-revenue"></div>
					</div>
				</div>
				<div class="col-md-4 mb-3">
					<div class="card h-100" style="border-top:4px solid #e74c3c">
						<div class="card-header"><b>📉 ${__("Expenses (KES)")}</b></div>
						<div class="card-body" id="profit-expenses"></div>
					</div>
				</div>
				<div class="col-md-4 mb-3">
					<div class="card h-100" style="border-top:4px solid #3498db">
						<div class="card-header"><b>📊 ${__("Gross Profit (KES)")}</b></div>
						<div class="card-body" id="profit-gross"></div>
					</div>
				</div>
			</div>

			<!-- Branch + Manifests -->
			<div class="row mt-1">
				<div class="col-md-6 mb-3">
					<div class="card">
						<div class="card-header"><b>${__("Branch Waiting Summary")}</b></div>
						<div id="branch-summary"></div>
					</div>
				</div>
				<div class="col-md-6 mb-3">
					<div class="card">
						<div class="card-header"><b>${__("Active Manifests on the Road")}</b></div>
						<div id="manifest-summary"></div>
					</div>
				</div>
			</div>

			<!-- Unclaimed warning -->
			<div class="row mt-1" id="unclaimed-warning-row"></div>

			<!-- Top routes + Today's parcels -->
			<div class="row mt-1">
				<div class="col-md-5 mb-3">
					<div class="card">
						<div class="card-header"><b>${__("Top Routes (Last 30 Days)")}</b></div>
						<div id="top-routes"></div>
					</div>
				</div>
				<div class="col-md-7 mb-3">
					<div class="card">
						<div class="card-header"><b>${__("Today's Parcels")}</b></div>
						<div id="recent-parcels"></div>
					</div>
				</div>
			</div>

		</div>
	`);

		load_dashboard(wrapper);
		$(wrapper).on("click", "#refresh-dashboard", () => load_dashboard(wrapper));
	};

frappe.pages["parcel-dashboard"].on_page_show = function (wrapper) {
	load_dashboard(wrapper);
};

// ─── Data loader ──────────────────────────────────────────────────────

function load_dashboard(wrapper) {
	frappe.call({
		method: `${DASHBOARD_API}.get_dashboard_data`,
		callback(r) {
			if (!r.message) return;
			const d = r.message;
			render_status_cards(d.status_counts);
			render_uninvoiced_card(d.uninvoiced_count);
			render_revenue(d.revenue);
			render_invoice_summary(d.payment_summary);
			render_profitability(d.revenue, d.profitability);
			render_branch_summary(d.branch_summary);
			render_manifests(d.manifests);
			render_unclaimed_warning(d.unclaimed_soon);
			render_top_routes(d.top_routes);
			render_recent_parcels(d.recent_parcels);
			$("#last-updated").text(__("Updated: {0}", [frappe.datetime.now_time()]));
		},
	});
}

// ─── Uninvoiced alert card ────────────────────────────────────────────

function render_uninvoiced_card(data) {
	const container = $("#uninvoiced-row");
	container.empty();
	if (!data || data.count === 0) return;

	const link = `/app/parcel?docstatus=1&sales_invoice=&sales_invoice=Is Not Set`;
	const amount = `KES ${format_number(data.total_amount || 0, null, 2)}`;

	container.html(`
		<div class="col-12">
			<a href="/app/parcel?docstatus=1" style="text-decoration:none" onclick="
				frappe.set_route('List', 'Parcel', {docstatus: 1, sales_invoice: ['is', '']});
				return false;
			">
				<div class="card" style="border-left:4px solid #e67e22;background:#fef9f0;">
					<div class="card-body py-2 px-3 d-flex justify-content-between align-items-center">
						<div>
							<span style="font-size:1.1rem;">🧾</span>
							<b style="font-size:0.95rem;margin-left:6px;color:#e67e22;">
								${__("{0} parcel(s) have not been invoiced", [data.count])}
							</b>
							<span class="text-muted small ml-2">${__("Total value:")} ${amount}</span>
						</div>
						<span class="text-muted small">${__("Click to view →")}</span>
					</div>
				</div>
			</a>
		</div>
	`);

	// Use frappe routing for the link
	container.find(".card").css("cursor", "pointer").on("click", () => {
		frappe.set_route("List", "Parcel", { docstatus: 1 });
		setTimeout(() => {
			frappe.route_hooks.after_load = (listview) => {
				listview.filter_area.add("Parcel", "sales_invoice", "is", "not set");
				listview.refresh();
			};
		}, 100);
	});
}

// ─── Status KPI cards ─────────────────────────────────────────────────

const STATUS_META = {
	"Received":               { color: "#5b8af0", icon: "📦" },
	"Dispatched":             { color: "#f4a261", icon: "🚌" },
	"In Transit":             { color: "#e76f51", icon: "🛣️"  },
	"Arrived at Destination": { color: "#8338ec", icon: "📍" },
	"Ready for Pickup":       { color: "#e6b800", icon: "🔔" },
	"Collected":              { color: "#2ecc71", icon: "✅" },
	"Returned":               { color: "#e74c3c", icon: "↩️" },
	"Lost":                   { color: "#c0392b", icon: "❌" },
	"Damaged":                { color: "#922b21", icon: "⚠️" },
	"Unclaimed":              { color: "#95a5a6", icon: "🕒" },
};

function render_status_cards(rows) {
	const container = $("#status-cards");
	container.empty();
	const counts = {};
	(rows || []).forEach(r => counts[r.status] = r.count);

	Object.entries(STATUS_META).forEach(([status, meta]) => {
		const count = counts[status] || 0;
		const link = `/app/parcel?status=${encodeURIComponent(status)}&docstatus=1`;
		container.append(`
			<div class="col-6 col-md-3 col-xl-2 mb-3">
				<a href="${link}" class="text-decoration-none">
					<div style="
						background:#fff;border-radius:6px;padding:14px 10px 10px;
						text-align:center;box-shadow:0 1px 4px rgba(0,0,0,.08);
						border-top:4px solid ${meta.color};height:100%;
						transition:box-shadow .15s;
					">
						<div style="font-size:1.5rem;line-height:1;margin-bottom:5px">${meta.icon}</div>
						<div style="font-size:1.9rem;font-weight:700;line-height:1">${count}</div>
						<div style="font-size:.7rem;text-transform:uppercase;letter-spacing:.04em;color:#888;margin-top:4px">${__(status)}</div>
					</div>
				</a>
			</div>
		`);
	});
}

// ─── Revenue ──────────────────────────────────────────────────────────

function render_revenue(rev) {
	rev = rev || {};
	const fmt = v => `KES ${format_number(v || 0, null, 2)}`;
	const change = rev.last_month > 0
		? (((rev.this_month - rev.last_month) / rev.last_month) * 100).toFixed(1)
		: null;
	const arrow = change === null ? ""
		: Number(change) >= 0
			? `<span class="text-success">▲ ${change}%</span>`
			: `<span class="text-danger">▼ ${Math.abs(change)}%</span>`;

	$("#revenue-summary").html(`
		<div class="d-flex justify-content-between py-1">
			<span class="text-muted">${__("This Month (Invoiced)")}</span>
			<span class="font-weight-semibold">${fmt(rev.this_month)} ${arrow}</span>
		</div>
		<div class="d-flex justify-content-between py-1">
			<span class="text-muted">${__("Last Month (Invoiced)")}</span>
			<span>${fmt(rev.last_month)}</span>
		</div>
		<div class="d-flex justify-content-between py-1">
			<span class="text-muted text-danger">${__("Outstanding")}</span>
			<span class="text-danger">${fmt(rev.outstanding)}</span>
		</div>
		<hr class="my-2">
		<div class="d-flex justify-content-between py-1">
			<span><b>${__("All Time (Invoiced)")}</b></span>
			<span><b>${fmt(rev.all_time)}</b></span>
		</div>
	`);
}

// ─── Profitability cards ──────────────────────────────────────────────

function render_profitability(rev, exp) {
	rev = rev || {};
	exp = exp || {};
	const fmt = v => `KES ${format_number(v || 0, null, 2)}`;

	const rev_this  = rev.this_month  || 0;
	const rev_last  = rev.last_month  || 0;
	const rev_all   = rev.all_time    || 0;

	const exp_this  = exp.expenses_this_month || 0;
	const exp_last  = exp.expenses_last_month || 0;
	const exp_all   = exp.expenses_all_time   || 0;

	const gp_this   = rev_this - exp_this;
	const gp_last   = rev_last - exp_last;
	const gp_all    = rev_all  - exp_all;

	function metric_row(label, value, color) {
		return `<div class="d-flex justify-content-between py-1">
			<span class="text-muted">${label}</span>
			<span class="font-weight-semibold" style="color:${color || "inherit"}">${fmt(value)}</span>
		</div>`;
	}

	// Revenue card
	$("#profit-revenue").html(
		metric_row(__("This Month"), rev_this) +
		metric_row(__("Last Month"), rev_last) +
		`<hr class="my-2">` +
		metric_row(__("All Time"), rev_all, "#2ecc71")
	);

	// Expenses card
	$("#profit-expenses").html(
		metric_row(__("This Month"), exp_this) +
		metric_row(__("Last Month"), exp_last) +
		`<hr class="my-2">` +
		metric_row(__("All Time"), exp_all, "#e74c3c")
	);

	// Gross Profit card
	const gp_color = gp_this >= 0 ? "#2ecc71" : "#e74c3c";
	const gp_all_color = gp_all >= 0 ? "#2ecc71" : "#e74c3c";
	$("#profit-gross").html(
		metric_row(__("This Month"), gp_this, gp_color) +
		metric_row(__("Last Month"), gp_last, gp_last >= 0 ? "#2ecc71" : "#e74c3c") +
		`<hr class="my-2">` +
		metric_row(__("All Time"), gp_all, gp_all_color)
	);
}

// ─── Invoice + Payment Mode ────────────────────────────────────────────

function render_invoice_summary(summary) {
	summary = summary || {};
	const inv = summary.invoices || {};
	const fmt = v => `KES ${format_number(v || 0, null, 2)}`;

	$("#invoice-summary").html(`
		<div class="d-flex justify-content-between py-1">
			<span class="text-muted">${__("Paid")}</span>
			<span class="text-success font-weight-semibold">
				${inv.paid || 0} <small class="text-muted">(${fmt(inv.paid_amount)})</small>
			</span>
		</div>
		<div class="d-flex justify-content-between py-1">
			<span class="text-muted">${__("Unpaid / Overdue")}</span>
			<span class="text-danger font-weight-semibold">
				${inv.unpaid || 0} <small class="text-muted">(${fmt(inv.outstanding_amount)})</small>
			</span>
		</div>
	`);

	const modes = summary.modes || [];
	let html = modes.map(m => `
		<div class="d-flex justify-content-between py-1">
			<span class="text-muted">${__(m.payment_mode)}</span>
			<span>${format_number(m.count, null, 0)}
				<small class="text-muted">(${fmt(m.total)})</small>
			</span>
		</div>
	`).join("") || `<p class="text-muted mt-2">${__("No data")}</p>`;
	$("#payment-mode-summary").html(html);
}

// ─── Branch summary ───────────────────────────────────────────────────

function render_branch_summary(rows) {
	if (!rows || !rows.length) {
		$("#branch-summary").html(`<p class="p-3 text-muted">${__("No pending parcels at any branch.")}</p>`);
		return;
	}
	let html = `<table class="table table-sm table-hover mb-0">
		<thead><tr>
			<th>${__("Branch")}</th>
			<th class="text-right">${__("Arrived")}</th>
			<th class="text-right">${__("Ready")}</th>
			<th class="text-right">${__("Unclaimed")}</th>
		</tr></thead><tbody>`;
	rows.forEach(r => {
		html += `<tr>
			<td><a href="/app/parcel?destination_branch=${encodeURIComponent(r.branch)}&docstatus=1">${r.branch}</a></td>
			<td class="text-right">${r.arrived || 0}</td>
			<td class="text-right font-weight-bold">${r.ready_for_pickup || 0}</td>
			<td class="text-right text-danger">${r.unclaimed || 0}</td>
		</tr>`;
	});
	html += "</tbody></table>";
	$("#branch-summary").html(html);
}

// ─── Active manifests ─────────────────────────────────────────────────

function render_manifests(rows) {
	if (!rows || !rows.length) {
		$("#manifest-summary").html(`<p class="p-3 text-muted">${__("No manifests on the road.")}</p>`);
		return;
	}
	let html = `<table class="table table-sm table-hover mb-0">
		<thead><tr>
			<th>${__("Manifest")}</th>
			<th>${__("Vehicle")}</th>
			<th>${__("Status")}</th>
			<th class="text-right">${__("Parcels")}</th>
			<th>${__("Departed")}</th>
		</tr></thead><tbody>`;
	rows.forEach(r => {
		const color = r.status === "In Transit" ? "orange" : "blue";
		html += `<tr>
			<td><a href="/app/parcel-manifest/${encodeURIComponent(r.name)}">${r.name}</a></td>
			<td>${r.vehicle}</td>
			<td><span class="indicator-pill ${color}">${__(r.status)}</span></td>
			<td class="text-right">${r.parcel_count}</td>
			<td>${r.departure_time ? frappe.datetime.str_to_user(r.departure_time) : "—"}</td>
		</tr>`;
	});
	html += "</tbody></table>";
	$("#manifest-summary").html(html);
}

// ─── Unclaimed soon warning ───────────────────────────────────────────

function render_unclaimed_warning(rows) {
	const container = $("#unclaimed-warning-row");
	container.empty();
	if (!rows || !rows.length) return;

	const tableRows = rows.map(r => `
		<tr>
			<td><a href="/app/parcel/${encodeURIComponent(r.name)}">${r.name}</a></td>
			<td>${r.recipient_name}</td>
			<td>${r.destination_branch}</td>
			<td>${frappe.datetime.str_to_user(r.modified)}</td>
			<td class="text-right">KES ${format_number(r.amount, null, 2)}</td>
		</tr>`).join("");

	container.html(`
		<div class="col-12 mb-3">
			<div class="card" style="border:1px solid #f39c12">
				<div class="card-header" style="background:#fef9e7;color:#7d6608">
					<b>⚠️ ${__("{0} parcel(s) will become Unclaimed within 3 days", [rows.length])}</b>
				</div>
				<table class="table table-sm mb-0">
					<thead><tr>
						<th>${__("Parcel")}</th><th>${__("Recipient")}</th>
						<th>${__("Branch")}</th><th>${__("Ready Since")}</th>
						<th class="text-right">${__("Amount")}</th>
					</tr></thead>
					<tbody>${tableRows}</tbody>
				</table>
			</div>
		</div>
	`);
}

// ─── Top routes ───────────────────────────────────────────────────────

function render_top_routes(rows) {
	if (!rows || !rows.length) {
		$("#top-routes").html(`<p class="p-3 text-muted">${__("No data for last 30 days.")}</p>`);
		return;
	}
	const max = rows[0].count;
	let html = `<div class="p-3">`;
	rows.forEach(r => {
		const pct = Math.round((r.count / max) * 100);
		html += `
			<div class="mb-2">
				<div class="d-flex justify-content-between small mb-1">
					<span>${r.origin_branch} → ${r.destination_branch}</span>
					<b>${r.count}</b>
				</div>
				<div style="background:#e9ecef;border-radius:3px;height:6px;">
					<div style="width:${pct}%;height:100%;background:#5b8af0;border-radius:3px;"></div>
				</div>
			</div>`;
	});
	html += "</div>";
	$("#top-routes").html(html);
}

// ─── Today's parcels ──────────────────────────────────────────────────

function render_recent_parcels(rows) {
	if (!rows || !rows.length) {
		$("#recent-parcels").html(`<p class="p-3 text-muted">${__("No parcels received today.")}</p>`);
		return;
	}
	const status_colors = {
		"Received":"blue","Dispatched":"orange","In Transit":"orange",
		"Arrived at Destination":"purple","Ready for Pickup":"yellow",
		"Collected":"green","Returned":"red","Lost":"red",
		"Damaged":"red","Unclaimed":"grey",
	};
	let html = `<table class="table table-sm table-hover mb-0">
		<thead><tr>
			<th>${__("Parcel #")}</th>
			<th>${__("Recipient")}</th>
			<th>${__("Destination")}</th>
			<th>${__("Status")}</th>
			<th>${__("Payment")}</th>
			<th class="text-right">${__("KES")}</th>
		</tr></thead><tbody>`;
	rows.forEach(r => {
		const paid = r.payment_status === "Paid";
		html += `<tr>
			<td><a href="/app/parcel/${encodeURIComponent(r.name)}">${r.name}</a></td>
			<td>${r.recipient_name}</td>
			<td>${r.destination_branch}</td>
			<td><span class="indicator-pill ${status_colors[r.status] || "grey"}">${__(r.status)}</span></td>
			<td><span class="indicator-pill ${paid ? "green" : "orange"}">${__(r.payment_status || "Unpaid")}</span></td>
			<td class="text-right">${format_number(r.amount, null, 2)}</td>
		</tr>`;
	});
	html += "</tbody></table>";
	$("#recent-parcels").html(html);
}
