sap.ui.define([
    "com/nhpc/zhrsecholdf9s1/controller/BaseController",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/export/Spreadsheet",
    "sap/ui/core/Fragment",
    "sap/ui/core/ValueState",
    "com/nhpc/zhrsecholdf9s1/utils/formatter",
    "com/nhpc/zhrsecholdf9s1/utils/messenger",
    "sap/ui/core/BusyIndicator",
    "sap/ui/core/format/NumberFormat",
], (BaseController, Filter, FilterOperator, Spreadsheet, Fragment, ValueState, formatter, messenger, BusyIndicator, NumberFormat) => {
    "use strict";

    return BaseController.extend("com.nhpc.zhrsecholdf9s1.controller.Detail", {
        formatter: formatter,
        onInit() {
            this.getRouter().getRoute("RouteDetail").attachPatternMatched(this._onRoutePatternMatched, this);
        },

        _onRoutePatternMatched: async function (oEvent) {
            let oArgs = oEvent.getParameter("arguments");
            let sPernr = oArgs.Pernr;
            let sNo = oArgs.Sno;
            let oResourceBundle = this.getResourceBundle();
            let oViewModel = this.getModel("viewModel");
            let oModel = this.getModel();
            //Start of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
            await this.getDefaultEmployeeDetails(sPernr);
            //End of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
            if (sPernr === "New") {
                oViewModel.setProperty("/formDetails/Status", "New");
                oViewModel.setProperty("/formDetails/StatusText", "New");
                oViewModel.setProperty("/TransactionHolding", []);
                oViewModel.setProperty("/TransactionRelatives", []);
                oViewModel.setProperty("/sNo", "");
                //Start of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
                await this.setUndertakingText(oViewModel.getProperty("/formDetails/EmployeeId"));
                //End of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
                this.byId("objPageHeader").setText(oResourceBundle.getText("createDialogTitle"));
                this.byId("objPageHeader1").setText(oResourceBundle.getText("createDialogTitle"));
            } else {
                oViewModel.setProperty("/sNo", sNo);
                await this.setFormDetails(sPernr, sNo);
                this.byId("objPageHeader").setText(oResourceBundle.getText("detailPageTitle", sNo));
                this.byId("objPageHeader1").setText(oResourceBundle.getText("detailPageTitle", sNo));
            }
            let Filters = [];
            let sPernrName = oViewModel.getProperty("/formDetails/EmployeeId");
            if (sPernrName) {
                Filters = [
                    new Filter(
                        "Pernr",
                        FilterOperator.EQ,
                        sPernrName
                    ),
                    new Filter(
                        "DropDown",
                        FilterOperator.EQ,
                        "X"
                    )
                ]
            }
            oModel.read("/RelativeMasterSet", {
                filters: Filters,
                success: function (oData) {
                    let aRelativeData = (oData.results || []).map(function (oItem) {
                        return {
                            NameOfImmediateRelatives: oItem.NameOfImmediateRelatives,
                            PanOfImmediateRelative: oItem.PanOfImmediateRelative,
                            RelationOfImmediateRelative: oItem.RelationOfImmediateRelative
                        };
                    });
                    oViewModel.setProperty("/relativeData", aRelativeData);
                    //================ Added By Rudra ========================
                    oViewModel.setProperty("/relativeDataLength", aRelativeData.length);
                    //==========================================================
                }.bind(this),
                reject: function (oError) {
                    messenger.error(JSON.parse(oError.responseText).error.message.value, function () {
                        this.getRouter().navTo("RouteDashboard", {}, {}, true);
                    }.bind(this));
                    reject(oError);
                }.bind(this)
            })
        },
        //Start of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
        setUndertakingText: async function (sPernr) {
            let oModel = this.getModel();
            let oViewModel = this.getModel("viewModel");
            let oFilter = [];
            oFilter.push(new Filter("formno", FilterOperator.EQ, "FORM9"));
            oFilter.push(new Filter("pernr", FilterOperator.EQ, sPernr));
            await new Promise((resolve, reject) => {
                BusyIndicator.show(0);
                oModel.read("/ZHR_CDS_IT_DECLARATION_F4H", {
                    filters: [oFilter],
                    success: function (oData) {
                        BusyIndicator.hide();
                        if (oData.results.length === 0) {
                            messenger.error("No Data Found");
                            return;
                        }
                        oViewModel.setProperty("/formDetails/UndertakingText", oData.results[0].formtext);
                        oViewModel.setProperty("/undertakingDocs", [
                            {
                                text: oData.results[0].formtext || "",
                                selected: false
                            }
                        ]);
                        //End of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
                        resolve();
                    },
                    error: function (oError) {
                        BusyIndicator.hide();
                        reject(oError);
                    }
                });
            });
        },

        setFormDetails: async function (sPernr, sNo) {
            let oModel = this.getModel();
            let oViewModel = this.getModel("viewModel");
            let oFilter = new Filter({
                filters: [
                    new Filter(
                        "Pernr",
                        FilterOperator.EQ,
                        sPernr
                    ),
                    new Filter(
                        "Sno",
                        FilterOperator.EQ,
                        sNo
                    ),
                    new Filter(
                        "FormNo",
                        FilterOperator.EQ,
                        "FORM9"
                    ),
                    new Filter(
                        "ApproverFlag",
                        FilterOperator.EQ,
                        "R"
                    )
                ],
                and: true
            });
            await new Promise((resolve, reject) => {
                BusyIndicator.show(0);
                oModel.read("/Form9headSet", {
                    filters: [oFilter],
                    urlParameters: {
                        "$expand": "Form9HeadToSelf,Form9HeadToRelatives"
                    },
                    success: function (oData) {
                        BusyIndicator.hide();
                        if (oData.results.length === 0) {
                            messenger.error("No Data Found");
                            return;
                        }
                        oData.results[0].Form9HeadToSelf.results.map(i => {
                            i.Noofsecuritiesprev = Number(i.Noofsecuritiesprev)?.toString();
                            i.Noofsecuritiesheld = Number(i.Noofsecuritiesheld)?.toString();
                            i.Securitypurchased = Number(i.Securitypurchased)?.toString();
                            i.Securitysold = Number(i.Securitysold)?.toString();
                            i.Securitypurchasedconso = Number(i.Securitypurchasedconso)?.toString();
                            i.Securitysoldconso = Number(i.Securitysoldconso)?.toString();
                        });
                        oData.results[0].Form9HeadToRelatives.results.map(i => {
                            i.Noofsecuritiesprev = Number(i.Noofsecuritiesprev)?.toString();
                            i.Noofsecuritiesheld = Number(i.Noofsecuritiesheld)?.toString();
                            i.Securitypurchased = Number(i.Securitypurchased)?.toString();
                            i.Securitysold = Number(i.Securitysold)?.toString();
                            i.Securitypurchasedconso = Number(i.Securitypurchasedconso)?.toString();
                            i.Securitysoldconso = Number(i.Securitysoldconso)?.toString();
                        });
                        oViewModel.setProperty("/formDetails/Fromdate", oData.results[0].Fromdate);
                        oViewModel.setProperty("/formDetails/Todate", oData.results[0].Todate);
                        oViewModel.setProperty("/formDetails/DateOfJoining", oData.results[0].DateOfJoiningDP)
                        oViewModel.setProperty("/TransactionHolding", oData.results[0].Form9HeadToSelf.results);
                        oViewModel.setProperty("/TransactionRelatives", oData.results[0].Form9HeadToRelatives.results);
                        oViewModel.setProperty("/formDetails/Status", oData.results[0].Status);
                        oViewModel.setProperty("/formDetails/StatusText", oData.results[0].StatusText);
                        oViewModel.setProperty("/formDetails/UndertakingText", oData.results[0].UndertakingText);
                        //Start of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
                        oViewModel.setProperty("/formDetails/HeaderText", oData.results[0].HeaderText);
                        oViewModel.setProperty("/formDetails/Designation", oData.results[0].Designation);
                        oViewModel.setProperty("/undertakingDocs", [
                            {
                                text: oData.results[0].UndertakingText || "",
                                selected: oData.results[0].Undertakingflg === "X"
                            }
                        ]);
                        //End of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
                        resolve();
                    },
                    error: function (oError) {
                        BusyIndicator.hide();
                        reject(oError);
                    }
                });
            });
        },
        getDefaultEmployeeDetails: function (sPernr) {
            return new Promise((resolve, reject) => {
                BusyIndicator.show(0);
                let oModel = this.getModel(),
                    oViewModel = this.getModel("viewModel");
                let aFilters = [
                    new Filter(
                        "DFLT",
                        FilterOperator.EQ,
                        "X"
                    )
                ];
                if (sPernr !== "New") {
                    aFilters = [
                        new Filter(
                            "PERNR",
                            FilterOperator.EQ,
                            sPernr
                        )
                    ];
                }
                oModel.read("/ZFI_GH_USER_F4", {
                    filters: aFilters,
                    success: async function (oResp) {
                        BusyIndicator.hide();
                        if (oResp.results && oResp.results.length > 0) {
                            oViewModel.setProperty("/formDetails/EmployeeId", oResp.results[0].PERNR);
                            oViewModel.setProperty("/formDetails/EmployeeName", oResp.results[0].ENAME);
                            oViewModel.setProperty("/formDetails/CompanyCode", oResp.results[0].BUKRS);
                            oViewModel.setProperty("/formDetails/EmployeeGrade", oResp.results[0].GRADE);
                            oViewModel.setProperty("/formDetails/EmployeeSubgrp", oResp.results[0].SUB_GROUP);
                            oViewModel.setProperty("/formDetails/EmployeeSubgrpText", oResp.results[0].GRADE);
                            oViewModel.setProperty("/formDetails/PersonnelSubArea", oResp.results[0].WERKS);
                            oViewModel.setProperty("/formDetails/PersonnelSubAreaText", oResp.results[0].PLANT);
                            oViewModel.setProperty("/formDetails/EmployeeDepartment", `${oResp.results[0].DEP_CODE} - ${oResp.results[0].DEP}`);
                            oViewModel.setProperty("/formDetails/USRID", oResp.results[0].USRID);
                            oViewModel.setProperty("/formDetails/MOBILE", oResp.results[0].MOBILE);
                            oViewModel.setProperty("/formDetails/EMAIL", oResp.results[0].EMAIL);
                            oViewModel.setProperty("/formDetails/DATE_JOIN", oResp.results[0].DATE_JOIN);
                            if (sPernr === "New") {
                                oViewModel.setProperty("/formDetails/Designation", oResp.results[0].DESIG);
                                let bFilters = [
                                    new Filter(
                                        "Pernr",
                                        FilterOperator.EQ,
                                        oResp.results[0].PERNR
                                    )
                                ];
                                new Promise((resolve, reject) => {
                                    oModel.read("/DPregistrationSet", {
                                        filters: bFilters,
                                        success: function (oData) {
                                            oViewModel.setProperty("/formDetails/DateOfJoining", oData.results[0].Designateddate);
                                            resolve();
                                        },
                                        error: function (oError) {
                                            reject(oError);
                                        }
                                    })
                                });
                            }
                        }
                        await this._getHistoryWithRemarksData(oResp.results[0].PERNR);
                        resolve();
                    }.bind(this),
                    error: function (oError) {
                        BusyIndicator.hide();
                        messenger.error(JSON.parse(oError.responseText).error.message.value, function () {
                            this.getRouter().navTo("RouteDashboard", {}, {}, true);
                        }.bind(this));
                        reject(oError);
                    }.bind(this)
                });
            });
        },

        _getHistoryWithRemarksData: function (Pernr) {
            var oModel = this.getModel();
            var oVM = this.getModel("viewModel");
            var Sno = oVM.getProperty("/sNo");
            var aFilters = [
                new Filter("Pernr", FilterOperator.EQ, Pernr),
                new Filter("FormNo", FilterOperator.EQ, "FORM9"),
                new Filter("ApplicationNo", FilterOperator.EQ, Sno)
            ];

            oModel.read("/RemarkHistorySet", {
                filters: aFilters,
                success: function (oData) {
                    oVM.setProperty("/History", oData.results);
                    console.log("History Data", oData.results);
                }.bind(this),

                error: function () {
                    MessageBox.error("unableToFetchApplicationDetails");
                }
            });
        },


        resetValueStates: function () {
            let oViewModel = this.getModel("viewModel");

            oViewModel.setProperty("/valueState/Noofsecuritiesprev", "None");
            oViewModel.setProperty("/valueState/securityPurchased", "None");
            oViewModel.setProperty("/valueState/Noofsecuritiesheld", "None");
            oViewModel.setProperty("/valueState/Dpclientid", "None");
            oViewModel.setProperty("/valueState/Transactiondate", "None");
            oViewModel.setProperty("/valueState/Securitypurchased", "None");
            oViewModel.setProperty("/valueState/Securitysold", "None");
            oViewModel.setProperty("/valueState/Offmarket", "None");
            oViewModel.setProperty("/valueState/Relativename", "None");
            oViewModel.setProperty("/valueState/Relativetype", "None");
            oViewModel.setProperty("/valueState/Others", "None");
            oViewModel.setProperty("/valueState/NatureOfSecurity", "None");
            //Start of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
            oViewModel.setProperty("/valueState/Securitysoldconso", "None");
            oViewModel.setProperty("/valueState/Securitypurchasedconso", "None");
            //End of Change: 06.11.2026: Balamurugan : Declaration added and total value label change

            oViewModel.setProperty("/valueStateText/Noofsecuritiesprev", null);
            oViewModel.setProperty("/valueStateText/securityPurchased", null);
            oViewModel.setProperty("/valueStateText/Noofsecuritiesheld", null);
            oViewModel.setProperty("/valueStateText/Dpclientid", null);
            oViewModel.setProperty("/valueStateText/Transactiondate", null);
            oViewModel.setProperty("/valueStateText/Securitypurchased", null);
            oViewModel.setProperty("/valueStateText/Securitysold", null);
            oViewModel.setProperty("/valueStateText/Offmarket", null);
            oViewModel.setProperty("/valueStateText/Relativename", null);
            oViewModel.setProperty("/valueStateText/Relativetype", null);
            oViewModel.setProperty("/valueStateText/Others", null);
            oViewModel.setProperty("/valueStateText/NatureOfSecurity", null);
            //Start of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
            oViewModel.setProperty("/valueStateText/Securitysoldconso", null);
            oViewModel.setProperty("/valueStateText/Securitypurchasedconso", null);
            //End of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
        },

        onAddTransactionHoldingDetails: async function () {
            this.resetValueStates();
            let oView = this.getView();
            let oViewModel = this.getModel("viewModel");
            let oModel = this.getModel();
            oViewModel.setProperty("/selectedTransactionHolding", {});
            oViewModel.setProperty("/selectedTransactionHoldingIndex", null);
            if (!this.oAddHoldingDialog) {
                this.oAddHoldingDialog = await Fragment.load({
                    name: "com.nhpc.zhrsecholdf9s1.fragment.TransactionHoldingsPopUp",
                    controller: this
                });
                oView.addDependent(this.oAddHoldingDialog);
            }
            this.oAddHoldingDialog.open();
        },

        onEditTransactionHoldingDetails: async function () {
            this.resetValueStates();
            let oView = this.getView();
            let oViewModel = this.getModel("viewModel");
            let oTable = this.byId("idTransactionHoldingTable");
            let iSelectedIndex = oTable.getSelectedIndex();
            if (iSelectedIndex < 0) {
                messenger.error(this.getResourceBundle().getText("selectRowToEdit"));
                return;
            }
            let oContext = oTable.getContextByIndex(iSelectedIndex);
            let oSelectedItem = oContext.getObject();
            let iIndex = iSelectedIndex;
            if (iIndex === 0) {
                oViewModel.setProperty("/editable/holdings/Noofsecuritiesprev", true);
            }
            let sData = structuredClone(oSelectedItem);
            oViewModel.setProperty("/selectedTransactionHolding", sData);
            oViewModel.setProperty("/selectedTransactionHoldingIndex", iIndex);
            if (!this.oAddHoldingDialog) {
                this.oAddHoldingDialog = await Fragment.load({
                    name: "com.nhpc.zhrsecholdf9s1.fragment.TransactionHoldingsPopUp",
                    controller: this
                });
                oView.addDependent(this.oAddHoldingDialog);
            }
            this.oAddHoldingDialog.open();
        },

        onDeleteTransactionHoldingDetails: function () {
            let oTable = this.byId("idTransactionHoldingTable");
            let oViewModel = this.getModel("viewModel");
            let oResourceBundle = this.getResourceBundle();
            let iSelectedIndex = oTable.getSelectedIndex();
            if (iSelectedIndex < 0) {
                messenger.error(oResourceBundle.getText("selectRowToDelete"));
                return;
            }
            let oTransactionHoldingTable = oViewModel.getProperty("/TransactionHolding");
            oTransactionHoldingTable.splice(iSelectedIndex, 1);
            oViewModel.setProperty("/TransactionHolding", oTransactionHoldingTable);
            oTable.clearSelection();
            // messenger.success(oResourceBundle.getText("transactionHoldingDetailsDeleted"));
        },

        onSaveTransactionHoldingDetails: function () {
            let oViewModel = this.getModel("viewModel");
            let oSecurityDetails = oViewModel.getProperty("/selectedTransactionHolding");
            let oTableData = oViewModel.getProperty("/TransactionHolding") || [];
            let isEdit = oViewModel.getProperty("/selectedTransactionHoldingIndex") !== null;
            let isValid = this.checkTransactionHoldingsDetailsValidation(oSecurityDetails);
            const oDate = new Date();
            const sDate =
                oDate.getFullYear().toString() +
                String(oDate.getMonth() + 1).padStart(2, "0") +
                String(oDate.getDate()).padStart(2, "0");
            oViewModel.setProperty("/selectedTransactionHolding/Confirmedon", sDate);
            oViewModel.setProperty("/selectedTransactionHolding/UUID", crypto.randomUUID());
            if (!isValid) {
                messenger.error(this.getResourceBundle().getText("fillAllRequiredFields"));
                return;
            }
            if (isEdit) {
                let index = oViewModel.getProperty("/selectedTransactionHoldingIndex");
                oTableData[index] = oSecurityDetails;
            } else {
                const oNow = new Date();
                const sDate =
                    oNow.getFullYear().toString() +
                    String(oNow.getMonth() + 1).padStart(2, "0") +
                    String(oNow.getDate()).padStart(2, "0");
                const sTime =
                    String(oNow.getHours()).padStart(2, "0") +
                    String(oNow.getMinutes()).padStart(2, "0") +
                    String(oNow.getSeconds()).padStart(2, "0");
                oViewModel.setProperty("/selectedTransactionHolding/Createdon", sDate);
                oViewModel.setProperty("/selectedTransactionHolding/CreatedAt", sTime);
                oTableData.push(oSecurityDetails);
            }
            oViewModel.setProperty("/TransactionHolding", oTableData);
            oViewModel.setProperty("/selectedTransactionHoldingIndex", {});
            this.updateDate();
            this.oAddHoldingDialog.close();
        },

        onCancelTransactionHoldingDetails: function () {
            this.oAddHoldingDialog.close();
        },

        checkTransactionHoldingsDetailsValidation: function (oSecurityDetails) {
            let oViewModel = this.getModel("viewModel");
            let errors = [];
            if (!oSecurityDetails.NatureOfSecurity) {
                oViewModel.setProperty("/valueState/NatureOfSecurity", ValueState.Error);
                oViewModel.setProperty("/valueStateText/NatureOfSecurity", this.getResourceBundle().getText("NatureOfSecurityRequired"));
                errors.push(this.getResourceBundle().getText("NatureOfSecurityRequired"));
            } else {
                oViewModel.setProperty("/valueState/NatureOfSecurity", ValueState.None);
                oViewModel.setProperty("/valueStateText/NatureOfSecurity", null);
            }
            if (!oSecurityDetails.Noofsecuritiesprev) {
                oViewModel.setProperty("/valueState/Noofsecuritiesprev", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Noofsecuritiesprev", this.getResourceBundle().getText("NoofsecuritiesprevRequired"));
                errors.push(this.getResourceBundle().getText("NoofsecuritiesprevRequired"));
            } else {
                oViewModel.setProperty("/valueState/Noofsecuritiesprev", ValueState.None);
                oViewModel.setProperty("/valueStateText/Noofsecuritiesprev", null);
            }
            if (!oSecurityDetails.TransactionType) {
                oViewModel.setProperty("/valueState/securityPurchased", ValueState.Error);
                oViewModel.setProperty("/valueStateText/securityPurchased", this.getResourceBundle().getText("securitypurchasedRequired"));
                errors.push(this.getResourceBundle().getText("securitypurchasedRequired"));
            } else {
                oViewModel.setProperty("/valueState/securityPurchased", ValueState.None);
                oViewModel.setProperty("/valueStateText/securityPurchased", null);
            }
            if (!oSecurityDetails.Noofsecuritiesheld) {
                oViewModel.setProperty("/valueState/Noofsecuritiesheld", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Noofsecuritiesheld", this.getResourceBundle().getText("NoofsecuritiesheldRequired"));
                errors.push(this.getResourceBundle().getText("NoofsecuritiesheldRequired"));
            } else {
                oViewModel.setProperty("/valueState/Noofsecuritiesheld", ValueState.None);
                oViewModel.setProperty("/valueStateText/Noofsecuritiesheld", null);
            }
            if (!oSecurityDetails.Dpclientid) {
                oViewModel.setProperty("/valueState/Dpclientid", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Dpclientid", this.getResourceBundle().getText("DpclientidRequired"));
                errors.push(this.getResourceBundle().getText("DpclientidRequired"));
            } else {
                oViewModel.setProperty("/valueState/Dpclientid", ValueState.None);
                oViewModel.setProperty("/valueStateText/Dpclientid", null);
            }
            if (!oSecurityDetails.Transactiondate) {
                oViewModel.setProperty("/valueState/Transactiondate", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Transactiondate", this.getResourceBundle().getText("TransactiondateRequired"));
                errors.push(this.getResourceBundle().getText("TransactiondateRequired"));
            } else {
                oViewModel.setProperty("/valueState/Transactiondate", ValueState.None);
                oViewModel.setProperty("/valueStateText/Transactiondate", null);
            }
            if ((!oSecurityDetails.Securitypurchased || oSecurityDetails.Securitypurchased == 0) && oSecurityDetails.TransactionType === "Bought") {
                oViewModel.setProperty("/valueState/Securitypurchased", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Securitypurchased", this.getResourceBundle().getText("SecurityPurchasedRequired"));
                errors.push(this.getResourceBundle().getText("SecuritypurchasedRequired"));
            } else {
                oViewModel.setProperty("/valueState/Securitypurchased", ValueState.None);
                oViewModel.setProperty("/valueStateText/Securitypurchased", null);
            }
            if ((!oSecurityDetails.Securitysold || oSecurityDetails.Securitysold == 0) && oSecurityDetails.TransactionType === "Sold") {
                oViewModel.setProperty("/valueState/Securitysold", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Securitysold", this.getResourceBundle().getText("SecuritysoldRequired"));
                errors.push(this.getResourceBundle().getText("SecuritysoldRequired"));
            } else {
                oViewModel.setProperty("/valueState/Securitysold", ValueState.None);
                oViewModel.setProperty("/valueStateText/Securitysold", null);
            }
            if ((!oSecurityDetails.Securitypurchasedconso || oSecurityDetails.Securitypurchasedconso == 0) && oSecurityDetails.TransactionType === "Bought") {
                oViewModel.setProperty("/valueState/Securitypurchasedconso", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Securitypurchasedconso", this.getResourceBundle().getText("SecuritypurchasedconsoRequired"));
                errors.push(this.getResourceBundle().getText("SecuritypurchasedconsoRequired"));
            } else {
                oViewModel.setProperty("/valueState/Securitypurchasedconso", ValueState.None);
                oViewModel.setProperty("/valueStateText/Securitypurchasedconso", null);
            }
            if ((!oSecurityDetails.Securitysoldconso || oSecurityDetails.Securitysoldconso == 0) && oSecurityDetails.TransactionType === "Sold") {
                oViewModel.setProperty("/valueState/Securitysoldconso", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Securitysoldconso", this.getResourceBundle().getText("SecuritysoldconsoRequired"));
                errors.push(this.getResourceBundle().getText("SecuritysoldconsoRequired"));
            } else {
                oViewModel.setProperty("/valueState/Securitysoldconso", ValueState.None);
                oViewModel.setProperty("/valueStateText/Securitysoldconso", null);
            }
            if (!oSecurityDetails.Offmarket) {
                oViewModel.setProperty("/valueState/Offmarket", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Offmarket", this.getResourceBundle().getText("OffmarketRequired"));
                errors.push(this.getResourceBundle().getText("OffmarketRequired"));
            } else {
                oViewModel.setProperty("/valueState/Offmarket", ValueState.None);
                oViewModel.setProperty("/valueStateText/Offmarket", null);
            }
            return errors.length === 0;
        },

        onTransactionHoldingTableUpdateFinish: function () {
            let oViewModel = this.getModel("viewModel");
            let aTransactionHoldings = oViewModel.getProperty("/TransactionHolding") || [];
            let iLength = aTransactionHoldings.length;
            oViewModel.setProperty("/TransactionHoldingLength", iLength);
        },

        onAddSecurityDetailsRelatives: async function () {
            this.resetValueStates();
            let oView = this.getView();
            let oViewModel = this.getModel("viewModel");
            oViewModel.setProperty("/selectedTransactionRelatives", {});
            oViewModel.setProperty("/selectedTransactionRelativesIndex", null);
            oViewModel.setProperty("/editable/relatives/Noofsecuritiesprev", true);
            oViewModel.setProperty("/editable/RelativeType", false);
            if (!this.oAddRelativeDialog) {
                this.oAddRelativeDialog = await Fragment.load({
                    name: "com.nhpc.zhrsecholdf9s1.fragment.TransactionRelativesPopUp",
                    controller: this
                });
                oView.addDependent(this.oAddRelativeDialog);
            }
            this.oAddRelativeDialog.open();
        },

        onEditSecurityDetailsRelatives: async function () {
            this.resetValueStates();
            let oView = this.getView();
            let oViewModel = this.getModel("viewModel");
            let oTable = this.byId("idTransactionRelativeTable");
            let iIndex = oTable.getSelectedIndex();
            if (iIndex < 0) {
                messenger.error(this.getResourceBundle().getText("selectRowToEdit"));
                return;
            }
            let oContext = oTable.getContextByIndex(iIndex);
            let oData = structuredClone(oContext.getObject());
            let aData = oViewModel.getProperty("/TransactionRelatives") || [];
            let bFirstOccurrence = true;
            for (let i = 0; i < iIndex; i++) {
                if (aData[i].Relativename === oData.Relativename) {
                    bFirstOccurrence = false;
                    break;
                }
            }
            oViewModel.setProperty("/editable/relatives/Noofsecuritiesprev", bFirstOccurrence);
            oViewModel.setProperty("/selectedTransactionRelatives", oData);
            if (oData.Relativetype === "Others") {
                oViewModel.setProperty("/editable/RelativeType", true);
            } else {
                oViewModel.setProperty("/editable/RelativeType", false);
            }
            oViewModel.setProperty("/selectedTransactionRelativesIndex", iIndex);
            if (!this.oAddRelativeDialog) {
                this.oAddRelativeDialog = await Fragment.load({
                    name: "com.nhpc.zhrsecholdf9s1.fragment.TransactionRelativesPopUp",
                    controller: this
                });
                oView.addDependent(this.oAddRelativeDialog);
            }
            this.oAddRelativeDialog.open();
        },
        onDeleteSecurityDetailsRelatives: function () {
            let oTable = this.byId("idTransactionRelativeTable");
            let oViewModel = this.getModel("viewModel");
            let oResourceBundle = this.getResourceBundle();
            let iIndex = oTable.getSelectedIndex();
            if (iIndex < 0) {
                messenger.error(oResourceBundle.getText("selectRowToDelete"));
                return;
            }
            let aTransactionRelatives = oViewModel.getProperty("/TransactionRelatives") || [];
            aTransactionRelatives.splice(iIndex, 1);
            oViewModel.setProperty("/TransactionRelatives", aTransactionRelatives);
            oTable.clearSelection();
            // messenger.success(oResourceBundle.getText("transactionRelativeDetailsDeleted"));
        },

        onSaveTransactionRelativeDetails: function () {
            let oViewModel = this.getModel("viewModel");
            let oSecurityDetails = oViewModel.getProperty("/selectedTransactionRelatives");
            let oTableData = oViewModel.getProperty("/TransactionRelatives") || [];
            let isEdit = oViewModel.getProperty("/selectedTransactionRelativesIndex") !== null;
            let isValid = this.checkTransactionRelativesDetailsValidation(oSecurityDetails);
            const oDate = new Date();
            const sDate =
                oDate.getFullYear().toString() +
                String(oDate.getMonth() + 1).padStart(2, "0") +
                String(oDate.getDate()).padStart(2, "0");
            oViewModel.setProperty("/selectedTransactionRelatives/Createdon", sDate);
            oViewModel.setProperty("/selectedTransactionRelatives/UUID", crypto.randomUUID());
            if (!isValid) {
                messenger.error(this.getResourceBundle().getText("fillAllRequiredFields"));
                return;
            }
            if (isEdit) {
                let index = oViewModel.getProperty("/selectedTransactionRelativesIndex");
                oTableData[index] = oSecurityDetails;
            } else {
                const oNow = new Date();
                const sDate =
                    oNow.getFullYear().toString() +
                    String(oNow.getMonth() + 1).padStart(2, "0") +
                    String(oNow.getDate()).padStart(2, "0");
                const sTime =
                    String(oNow.getHours()).padStart(2, "0") +
                    String(oNow.getMinutes()).padStart(2, "0") +
                    String(oNow.getSeconds()).padStart(2, "0");
                oViewModel.setProperty("/selectedTransactionRelatives/Createdon", sDate);
                oViewModel.setProperty("/selectedTransactionRelatives/CreatedAt", sTime);
                oTableData.push(oSecurityDetails);
            }
            oViewModel.setProperty("/TransactionRelatives", oTableData);
            oViewModel.setProperty("/selectedTransactionRelativesIndex", {});
            this.updateDate();
            this.oAddRelativeDialog.close();
        },

        onCancelTransactionRelativeDetails: function () {
            this.oAddRelativeDialog.close();
        },

        checkTransactionRelativesDetailsValidation: function (oSecurityDetails) {
            let oViewModel = this.getModel("viewModel");
            let errors = [];
            if (!oSecurityDetails.NatureOfSecurity) {
                oViewModel.setProperty("/valueState/NatureOfSecurity", ValueState.Error);
                oViewModel.setProperty("/valueStateText/NatureOfSecurity", this.getResourceBundle().getText("NatureOfSecurityRequired"));
                errors.push(this.getResourceBundle().getText("NatureOfSecurityRequired"));
            } else {
                oViewModel.setProperty("/valueState/NatureOfSecurity", ValueState.None);
                oViewModel.setProperty("/valueStateText/NatureOfSecurity", null);
            }
            if (!oSecurityDetails.Relativename) {
                oViewModel.setProperty("/valueState/Relativename", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Relativename", this.getResourceBundle().getText("RelativenameRequired"));
                errors.push(this.getResourceBundle().getText("RelativenameRequired"));
            } else {
                oViewModel.setProperty("/valueState/Relativename", ValueState.None);
                oViewModel.setProperty("/valueStateText/Relativename", null);
            }
            if (!oSecurityDetails.Noofsecuritiesprev) {
                oViewModel.setProperty("/valueState/Noofsecuritiesprev", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Noofsecuritiesprev", this.getResourceBundle().getText("NoofsecuritiesprevRequired"));
                errors.push(this.getResourceBundle().getText("NoofsecuritiesprevRequired"));
            } else {
                oViewModel.setProperty("/valueState/Noofsecuritiesprev", ValueState.None);
                oViewModel.setProperty("/valueStateText/Noofsecuritiesprev", null);
            }
            if (!oSecurityDetails.TransactionType) {
                oViewModel.setProperty("/valueState/securityPurchased", ValueState.Error);
                oViewModel.setProperty("/valueStateText/securityPurchased", this.getResourceBundle().getText("securitypurchasedRequired"));
                errors.push(this.getResourceBundle().getText("securitypurchasedRequired"));
            } else {
                oViewModel.setProperty("/valueState/securityPurchased", ValueState.None);
                oViewModel.setProperty("/valueStateText/securityPurchased", null);
            }
            if (!oSecurityDetails.Noofsecuritiesheld) {
                oViewModel.setProperty("/valueState/Noofsecuritiesheld", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Noofsecuritiesheld", this.getResourceBundle().getText("NoofsecuritiesheldRequired"));
                errors.push(this.getResourceBundle().getText("NoofsecuritiesheldRequired"));
            } else {
                oViewModel.setProperty("/valueState/Noofsecuritiesheld", ValueState.None);
                oViewModel.setProperty("/valueStateText/Noofsecuritiesheld", null);
            }
            if (!oSecurityDetails.Dpclientid) {
                oViewModel.setProperty("/valueState/Dpclientid", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Dpclientid", this.getResourceBundle().getText("DpclientidRequired"));
                errors.push(this.getResourceBundle().getText("DpclientidRequired"));
            } else {
                oViewModel.setProperty("/valueState/Dpclientid", ValueState.None);
                oViewModel.setProperty("/valueStateText/Dpclientid", null);
            }
            if (!oSecurityDetails.Relativetype) {
                oViewModel.setProperty("/valueState/Relativetype", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Relativetype", this.getResourceBundle().getText("RelativeTypeRequired"));
                errors.push(this.getResourceBundle().getText("RelativetypeRequired"));
            } else {
                oViewModel.setProperty("/valueState/Relativetype", ValueState.None);
                oViewModel.setProperty("/valueStateText/Relativetype", null);
            }
            if (oSecurityDetails.Relativename === "Others" && !oSecurityDetails.Others) {
                oViewModel.setProperty("/valueState/Others", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Others", this.getResourceBundle().getText("OthersRequired"));
                errors.push(this.getResourceBundle().getText("OthersRequired"));
            } else {
                oViewModel.setProperty("/valueState/Others", ValueState.None);
                oViewModel.setProperty("/valueStateText/Others", null);
            }
            if (!oSecurityDetails.Transactiondate) {
                oViewModel.setProperty("/valueState/Transactiondate", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Transactiondate", this.getResourceBundle().getText("TransactiondateRequired"));
                errors.push(this.getResourceBundle().getText("TransactiondateRequired"));
            } else {
                oViewModel.setProperty("/valueState/Transactiondate", ValueState.None);
                oViewModel.setProperty("/valueStateText/Transactiondate", null);
            }
            if ((!oSecurityDetails.Securitypurchased || oSecurityDetails.Securitypurchased == 0) && oSecurityDetails.TransactionType === "Bought") {
                oViewModel.setProperty("/valueState/Securitypurchased", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Securitypurchased", this.getResourceBundle().getText("SecurityPurchasedRequired"));
                errors.push(this.getResourceBundle().getText("SecuritypurchasedRequired"));
            } else {
                oViewModel.setProperty("/valueState/Securitypurchased", ValueState.None);
                oViewModel.setProperty("/valueStateText/Securitypurchased", null);
            }
            if ((!oSecurityDetails.Securitysold || oSecurityDetails.Securitysold == 0) && oSecurityDetails.TransactionType === "Sold") {
                oViewModel.setProperty("/valueState/Securitysold", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Securitysold", this.getResourceBundle().getText("SecuritysoldRequired"));
                errors.push(this.getResourceBundle().getText("SecuritysoldRequired"));
            } else {
                oViewModel.setProperty("/valueState/Securitysold", ValueState.None);
                oViewModel.setProperty("/valueStateText/Securitysold", null);
            }
            if ((!oSecurityDetails.Securitypurchasedconso || oSecurityDetails.Securitypurchasedconso == 0) && oSecurityDetails.TransactionType === "Bought") {
                oViewModel.setProperty("/valueState/Securitypurchasedconso", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Securitypurchasedconso", this.getResourceBundle().getText("SecuritypurchasedconsoRequired"));
                errors.push(this.getResourceBundle().getText("SecuritypurchasedconsoRequired"));
            } else {
                oViewModel.setProperty("/valueState/Securitypurchasedconso", ValueState.None);
                oViewModel.setProperty("/valueStateText/Securitypurchasedconso", null);
            }
            if ((!oSecurityDetails.Securitysoldconso || oSecurityDetails.Securitysoldconso == 0) && oSecurityDetails.TransactionType === "Sold") {
                oViewModel.setProperty("/valueState/Securitysoldconso", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Securitysoldconso", this.getResourceBundle().getText("SecuritysoldconsoRequired"));
                errors.push(this.getResourceBundle().getText("SecuritysoldconsoRequired"));
            } else {
                oViewModel.setProperty("/valueState/Securitysoldconso", ValueState.None);
                oViewModel.setProperty("/valueStateText/Securitysoldconso", null);
            }
            if (!oSecurityDetails.Offmarket) {
                oViewModel.setProperty("/valueState/Offmarket", ValueState.Error);
                oViewModel.setProperty("/valueStateText/Offmarket", this.getResourceBundle().getText("OffmarketRequired"));
                errors.push(this.getResourceBundle().getText("OffmarketRequired"));
            } else {
                oViewModel.setProperty("/valueState/Offmarket", ValueState.None);
                oViewModel.setProperty("/valueStateText/Offmarket", null);
            }
            return errors.length === 0;
        },
        onTransactionRelativeTableUpdateFinish: function () {
            let oViewModel = this.getModel("viewModel");
            let aTransactionRelatives = oViewModel.getProperty("/TransactionRelatives") || [];
            let iLength = aTransactionRelatives.length;
            oViewModel.setProperty("/TransactionRelativesLength", iLength);
        },
        onRelativeChange: async function (oEvent) {
            await this.onComboboxChange(oEvent);
            let that = this;
            let oModel = this.getModel();
            let oViewModel = this.getModel("viewModel");
            let sNatureOfSecurity = oViewModel.getProperty("/selectedTransactionRelatives/NatureOfSecurity");
            let oResourceBundle = this.getResourceBundle();
            let sRelative = oEvent.getSource().getSelectedKey().trim();
            if (!sNatureOfSecurity || !sRelative) {
                oViewModel.setProperty("/selectedTransactionRelatives/Noofsecuritiesprev", "");
                oViewModel.setProperty("/selectedTransactionRelatives/Noofsecuritiesheld", "");
                oViewModel.setProperty("/selectedTransactionRelatives/Relativetype", "");
                oViewModel.setProperty("/selectedTransactionRelatives/PanNumber", "");
                oViewModel.setProperty("/editable/relatives/Noofsecuritiesprev", false);
                oViewModel.setProperty("/editable/RelativeType", false);
                return;
            }
            var oData = oEvent.getSource().getSelectedItem()?.getBindingContext("viewModel").getObject();
            oViewModel.setProperty("/selectedTransactionRelatives/Relativetype", oData.RelationOfImmediateRelative);
            // oViewModel.setProperty("/selectedTransactionRelatives/Relativeno", oData.RelativeType);
            oViewModel.setProperty("/selectedTransactionRelatives/PanNumber", oData.PanOfImmediateRelative);
            if (sRelative === "Others") {
                oViewModel.setProperty("/editable/RelativeType", true);
            } else {
                oViewModel.setProperty("/editable/RelativeType", false);
            }
            let aData = oViewModel.getProperty("/TransactionRelatives") || [];
            let oLatestRecord = null;
            for (let i = aData.length - 1; i >= 0; i--) {
                if (aData[i].Relativename === sRelative && aData[i].NatureOfSecurity === sNatureOfSecurity) {
                    oLatestRecord = aData[i];
                    break;
                }
            }
            if (oLatestRecord) {
                oViewModel.setProperty("/selectedTransactionRelatives/Noofsecuritiesprev", oLatestRecord.Noofsecuritiesheld);
                oViewModel.setProperty("/editable/relatives/Noofsecuritiesprev", false);
            } else {
                let aFilters = [new Filter("SelfFlag", FilterOperator.EQ, "RELATIVE"), new Filter("Pernr", FilterOperator.EQ, oViewModel.getProperty("/formDetails/EmployeeId")),
                new Filter("RelativeType", FilterOperator.EQ, oData.RelationOfImmediateRelative), new Filter("NatureOfSecurity", FilterOperator.EQ, oViewModel.getProperty("/selectedTransactionRelatives/NatureOfSecurity")),
                new Filter("PanNumber", FilterOperator.EQ, oData.PanOfImmediateRelative)
                ]
                await new Promise((resolve, reject) => {
                    BusyIndicator.show(0);
                    oModel.read("/PreviousSecuritiesSet", {
                        filters: aFilters,
                        success: function (oData) {
                            let sSecurities = oData.results[0].NoOfSecuritiesheld;
                            let isForm8 = oData.results[0].FromForm8;
                            let isForm11 = oData.results[0].FromForm11;
                            if (oData.results[0].NoOfSecuritiesheld !== "NO") {
                                if (isForm8 === "X" || isForm11 === "X") {
                                    messenger.confirm(
                                        oResourceBundle.getText("form8WarningTitle"),
                                        oResourceBundle.getText("form8WarningText"),
                                        oResourceBundle.getText("okBtnText"),
                                        null,
                                        function () {
                                            oViewModel.setProperty(
                                                "/selectedTransactionRelatives/Noofsecuritiesprev",
                                                Number(sSecurities).toString()
                                            );
                                            that.updateNoOfSecuirites(oEvent);
                                            oViewModel.setProperty(
                                                "/editable/relatives/Noofsecuritiesprev",
                                                true
                                            );
                                        }.bind(this)
                                    );
                                } else {
                                    oViewModel.setProperty(
                                        "/selectedTransactionRelatives/Noofsecuritiesprev",
                                        Number(sSecurities).toString()
                                    );
                                    oViewModel.setProperty(
                                        "/editable/relatives/Noofsecuritiesprev",
                                        false
                                    );
                                }
                                // let securities = oData.results[0].NoOfSecuritiesheld;
                                // oViewModel.setProperty("/selectedTransactionRelatives/Noofsecuritiesprev", Number(securities).toString());
                                // oViewModel.setProperty("/editable/relatives/Noofsecuritiesprev", false);
                            } else {
                                oViewModel.setProperty("/selectedTransactionRelatives/Noofsecuritiesprev", null);
                                oViewModel.setProperty("/editable/relatives/Noofsecuritiesprev", true);
                            }
                            that.updateNoOfSecuirites(oEvent);
                            BusyIndicator.hide();
                            resolve()
                        },
                        reject: function (oError) {
                            BusyIndicator.hide();
                            oViewModel.setProperty("/selectedTransactionRelatives/Noofsecuritiesprev", null);
                            oViewModel.setProperty("/editable/relatives/Noofsecuritiesprev", true);
                            reject()
                        }
                    })
                });
            }
        },

        onRelativeNatureOfSecurityChange: async function (oEvent) {
            await this.onComboboxChange(oEvent);
            let oModel = this.getModel();
            let that = this;
            let oViewModel = this.getModel("viewModel");
            let sPan = oViewModel.getProperty("/selectedTransactionRelatives/PanNumber");
            let sRelativeText = oViewModel.getProperty("/selectedTransactionRelatives/Relativetype");
            let sNatureOfSecurity = oEvent.getSource()?.getSelectedKey();
            let oResourceBundle = this.getResourceBundle();
            if (!sRelativeText || !sNatureOfSecurity) {
                oViewModel.setProperty("/selectedTransactionRelatives/Noofsecuritiesprev", "");
                oViewModel.setProperty("/selectedTransactionRelatives/Noofsecuritiesheld", "");
                oViewModel.setProperty("/editable/relatives/Noofsecuritiesprev", false);
                return;
            }
            let sRelative = oEvent.getSource().getSelectedKey().trim();
            let aData = oViewModel.getProperty("/TransactionRelatives") || [];
            let oLatestRecord = null;
            for (let i = aData.length - 1; i >= 0; i--) {
                if (aData[i].Relativename === sRelative) {
                    oLatestRecord = aData[i];
                    break;
                }
            }
            oViewModel.getProperty("/selectedTransactionRelatives/Relativetype");
            oViewModel.getProperty("/selectedTransactionRelatives/Relativeno");
            if (oLatestRecord) {
                oViewModel.setProperty("/selectedTransactionRelatives/Noofsecuritiesprev", oLatestRecord.Noofsecuritiesheld);
                oViewModel.setProperty("/editable/relatives/Noofsecuritiesprev", false);
            } else {
                let aFilters = [new Filter("SelfFlag", FilterOperator.EQ, "RELATIVE"), new Filter("Pernr", FilterOperator.EQ, oViewModel.getProperty("/formDetails/EmployeeId")),
                new Filter("RelativeType", FilterOperator.EQ, sRelativeText), new Filter("PanNumber", FilterOperator.EQ, sPan), new Filter("NatureOfSecurity", FilterOperator.EQ, sNatureOfSecurity)
                ]
                await new Promise((resolve, reject) => {
                    BusyIndicator.show(0);
                    oModel.read("/PreviousSecuritiesSet", {
                        filters: aFilters,
                        success: function (oData) {
                            if (oData.results[0].NoOfSecuritiesheld !== "NO") {
                                let sSecurities = oData.results[0].NoOfSecuritiesheld;
                                let isForm8 = oData.results[0].FromForm8;
                                let isForm11 = oData.results[0].FromForm11;
                                if (isForm8 === "X" || isForm11 === "X") {
                                    messenger.confirm(
                                        oResourceBundle.getText("form8WarningTitle"),
                                        oResourceBundle.getText("form8WarningText"),
                                        oResourceBundle.getText("okBtnText"),
                                        null,
                                        function () {
                                            oViewModel.setProperty(
                                                "/selectedTransactionRelatives/Noofsecuritiesprev",
                                                Number(sSecurities).toString()
                                            );
                                            that.updateNoOfSecuirites(oEvent);
                                            oViewModel.setProperty(
                                                "/editable/relatives/Noofsecuritiesprev",
                                                true
                                            );
                                        }.bind(this)
                                    );
                                } else {
                                    oViewModel.setProperty(
                                        "/selectedTransactionRelatives/Noofsecuritiesprev",
                                        Number(sSecurities).toString()
                                    );
                                    oViewModel.setProperty(
                                        "/editable/relatives/Noofsecuritiesprev",
                                        false
                                    );
                                }
                                // let securities = oData.results[0].NoOfSecuritiesheld;
                                // oViewModel.setProperty("/selectedTransactionRelatives/Noofsecuritiesprev", Number(securities).toString());
                                // oViewModel.setProperty("/editable/relatives/Noofsecuritiesprev", false);
                            } else {
                                oViewModel.setProperty("/selectedTransactionRelatives/Noofsecuritiesprev", null);
                                oViewModel.setProperty("/editable/relatives/Noofsecuritiesprev", true);
                            }
                            that.updateNoOfSecuirites(oEvent);
                            BusyIndicator.hide();
                            resolve()
                        },
                        reject: function (oError) {
                            BusyIndicator.hide();
                            oViewModel.setProperty("/selectedTransactionRelatives/Noofsecuritiesprev", null);
                            oViewModel.setProperty("/editable/relatives/Noofsecuritiesprev", true);
                            reject()
                        }
                    })
                });
            }
        },

        updateDate: function () {
            let oViewModel = this.getModel("viewModel");

            let aHoldingsData = oViewModel.getProperty("/TransactionHolding") || [];
            let aRelativesData = oViewModel.getProperty("/TransactionRelatives") || [];

            let aAllData = [...aHoldingsData, ...aRelativesData];
            let aDates = aAllData
                .map(function (oItem) {
                    return oItem.Transactiondate;
                })
                .filter(function (sDate) {
                    return !!sDate;
                });

            if (aDates.length === 0) {
                oViewModel.setProperty("/formDetails/Fromdate", "");
                oViewModel.setProperty("/formDetails/Todate", "");
                return;
            }

            let sFromDate = aDates.reduce(function (min, date) {
                return date < min ? date : min;
            });

            let sToDate = aDates.reduce(function (max, date) {
                return date > max ? date : max;
            });

            oViewModel.setProperty("/formDetails/Fromdate", sFromDate);
            oViewModel.setProperty("/formDetails/Todate", sToDate);
        },

        handleSaveBtnPress: async function (oEvent) {
            var oResourceBundle = this.getResourceBundle(),
                sTitle = oResourceBundle.getText("CONFIRM_TITLE"),
                sText = oResourceBundle.getText("CONFIRM_TEXT_SAVE_REQUEST"),
                aErrors = [],
                oViewModel = this.getModel("viewModel"),
                oFormDetails = oViewModel.getProperty("/formDetails");
            var oModel = this.getModel();
            messenger.confirm(sTitle, sText, "Confirm", "Cancel", async function () {
                BusyIndicator.show(0);
                this.sActionFlag = "01";
                let oPayload = await this.createRequestPayload();
                oModel.create("/Form9headSet", oPayload, {
                    success: function (oResp) {
                        BusyIndicator.hide();
                        if (oPayload.Delayed === "Delayed") {
                            messenger.success(oResourceBundle.getText("FinalSaveMsgDelayed", [oResp.Sno]), () => {
                                this.getRouter().navTo("RouteDashboard", {}, {}, true);
                            });
                        } else {
                            messenger.success(oResourceBundle.getText("FinalSaveMsg", oResp.Sno), () => {
                                this.getRouter().navTo("RouteDashboard", {}, {}, true);
                            });
                        }

                    }.bind(this),
                    error: function (oError) {
                        BusyIndicator.hide();
                        messenger.error(JSON.parse(oError.responseText).error.message.value);
                    }.bind(this)
                });
            }.bind(this));
        },
        handleSubmitBtnPress: async function (oEvent) {
            var oResourceBundle = this.getResourceBundle(),
                sTitle = oResourceBundle.getText("CONFIRM_TITLE"),
                sText = oResourceBundle.getText("CONFIRM_TEXT_FINAL_REQUEST"),
                bProceed = this.validateSubmitRequestDetails();
            var oModel = this.getModel();
            if (bProceed) {
                messenger.confirm(sTitle, sText, "Confirm", "Cancel", async function () {
                    BusyIndicator.show(0);
                    this.sActionFlag = "02";
                    let oPayload = await this.createRequestPayload();
                    oModel.create("/Form9headSet", oPayload, {
                        success: function (oResp) {
                            BusyIndicator.hide();
                            if (oPayload.Delayed === "Delayed") {
                                messenger.success(oResourceBundle.getText("FinalSuccessMsgDelayed", [oResp.Sno]), () => {
                                    this.getRouter().navTo("RouteDashboard", {}, {}, true);
                                });
                            } else {
                                messenger.success(oResourceBundle.getText("FinalSuccessMsg", oResp.Sno), () => {
                                    this.getRouter().navTo("RouteDashboard", {}, {}, true);
                                });
                            }
                        }.bind(this),
                        error: function (oError) {
                            BusyIndicator.hide();
                            messenger.error(JSON.parse(oError.responseText).error.message.value);
                        }.bind(this)
                    });
                }.bind(this));
            }
        },
        validateSubmitRequestDetails: function () {
            let oResourceBundle = this.getResourceBundle();
            let bProceed = true;
            let oViewModel = this.getModel("viewModel");
            let aHoldingsData = oViewModel.getProperty("/TransactionHolding") || [];
            let aRelativesData = oViewModel.getProperty("/TransactionRelatives") || [];
            if (aHoldingsData.length === 0 && aRelativesData.length === 0) {
                bProceed = false;
                messenger.error(oResourceBundle.getText("atLeastOneLineItemErrorMsg"));
            }
            //Start of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
            const aUndertakingDocs = oViewModel.getProperty("/undertakingDocs") || [];
            const bAllSelected = aUndertakingDocs.length > 0 &&
                aUndertakingDocs.every(oDoc => oDoc.selected === true);
            if (!bAllSelected) {
                messenger.error(oResourceBundle.getText("undertakingErrorMsg"));
                return;
            }
            //End of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
            return bProceed;
        },
        createRequestPayload: async function () {
            var oViewModel = this.getModel("viewModel"),
                oFormDetails = oViewModel.getProperty("/formDetails"),
                oHoldingsData = oViewModel.getProperty("/TransactionHolding"),
                oRelativesData = oViewModel.getProperty("/TransactionRelatives");
            const oStatus = await this.checkTransactionStatus(
                oHoldingsData,
                oRelativesData
            );
            let sDelayed = "", sContra = "";
            if (oStatus.delayed) {
                sDelayed = "Delayed";
            } else {
                sDelayed = "No";
            }
            if (oStatus.contra) {
                sContra = "Contra";
            } else {
                sContra = "No";
            }
            var oPayload = {
                "Pernr": oFormDetails.EmployeeId,
                "EmployeeName": oFormDetails.EmployeeName,
                "Department": oFormDetails.EmployeeDepartment,
                "DateOfJoiningDP": oFormDetails.DateOfJoining,
                Designation: oFormDetails.Designation,
                Status: this.sActionFlag,
                Form9HeadToSelf: oHoldingsData,
                Form9HeadToRelatives: oRelativesData,
                Fromdate: oFormDetails.Fromdate,
                Todate: oFormDetails.Todate,
                Delayed: sDelayed,
                Contra: sContra,
                FormNo: "FORM9",
                //Start of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
                Undertakingflg: oViewModel.getProperty("/undertakingDocs/0/selected") === true ? "X" : ""
                //End of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
            };
            let sNo = oViewModel.getProperty("/sNo");
            if (sNo) {
                oPayload.Sno = sNo
            }
            return oPayload;
        },
        handlePreviewBtnPress: async function () {
            let oView = this.getView();
            if (!this.oPreviewDialog) {
                this.oPreviewDialog = await Fragment.load({
                    name: "com.nhpc.zhrsecholdf9s1.fragment.Form9Preview",
                    controller: this
                });
                oView.addDependent(this.oPreviewDialog);
            }
            this.oPreviewDialog.open();
        },
        onForm9PreviewCancel: function () {
            this.oPreviewDialog.close();
        },
        checkTransactionStatus: async function (oHoldingsData, oRelativesData) {

            let bDelayed = false;
            let bContra = false;
            let iMaxDelayedDays = 0;

            const oModel = this.getModel();
            const sPernr = this.getModel("viewModel")
                .getProperty("/formDetails/EmployeeId");

            // ------------------------------------------------
            // TODAY
            // ------------------------------------------------

            const oToday = new Date();
            oToday.setHours(0, 0, 0, 0);

            // ------------------------------------------------
            // DATE PARSER
            // yyyyMMdd -> Date
            // ------------------------------------------------

            function parseDate(sDate) {

                const sValue = String(sDate);

                const oDate = new Date(
                    Number(sValue.substring(0, 4)),
                    Number(sValue.substring(4, 6)) - 1,
                    Number(sValue.substring(6, 8))
                );

                oDate.setHours(0, 0, 0, 0);

                return oDate;
            }

            // ------------------------------------------------
            // TRADING DAYS CALCULATION
            // Saturday & Sunday excluded
            // ------------------------------------------------

            function getTradingDaysBetween(oStartDate, oEndDate) {

                let iTradingDays = 0;

                const oDate = new Date(oStartDate);
                oDate.setHours(0, 0, 0, 0);

                while (oDate < oEndDate) {

                    oDate.setDate(oDate.getDate() + 1);

                    const iDay = oDate.getDay();

                    // Monday-Friday
                    if (iDay !== 0 && iDay !== 6) {
                        iTradingDays++;
                    }
                }

                return iTradingDays;
            }

            // ------------------------------------------------
            // ALL TRANSACTIONS
            // ------------------------------------------------

            const aAllTransactions = [
                ...(oHoldingsData || []),
                ...(oRelativesData || [])
            ];

            // =================================================
            // 1. DELAYED CHECK
            // =================================================

            for (const oTransaction of aAllTransactions) {

                if (!oTransaction.Transactiondate) {
                    continue;
                }

                const oTransactionDate =
                    parseDate(oTransaction.Transactiondate);

                const iTradingDays =
                    getTradingDaysBetween(
                        oTransactionDate,
                        oToday
                    );

                // More than 2 trading days = delayed
                if (iTradingDays > 2) {

                    bDelayed = true;

                    iMaxDelayedDays = Math.max(
                        iMaxDelayedDays,
                        iTradingDays - 2
                    );
                }
            }

            // =================================================
            // 2. LOCAL CONTRA CHECK
            // =================================================
            //
            // Self Buy       -> Self Sell       = Contra
            // Self Buy       -> Relative Sell   = Contra
            // Relative Buy  -> Self Sell       = Contra
            // Relative Buy  -> Relative Sell   = Contra
            //
            // Same transaction type = NOT Contra
            // Within 180 calendar days = Contra
            // =================================================

            const aContraTransactions = [
                ...(oHoldingsData || []),
                ...(oRelativesData || [])
            ];

            for (let i = 0; i < aContraTransactions.length; i++) {

                const oCurrent = aContraTransactions[i];

                if (
                    !oCurrent.Transactiondate ||
                    !oCurrent.TransactionType
                ) {
                    continue;
                }

                for (
                    let j = i + 1;
                    j < aContraTransactions.length;
                    j++
                ) {

                    const oNext = aContraTransactions[j];

                    if (
                        !oNext.Transactiondate ||
                        !oNext.TransactionType
                    ) {
                        continue;
                    }

                    // ----------------------------------------
                    // Same transaction type = NOT Contra
                    // ----------------------------------------

                    if (
                        oCurrent.TransactionType ===
                        oNext.TransactionType
                    ) {
                        continue;
                    }

                    // ----------------------------------------
                    // Date difference
                    // ----------------------------------------

                    const oDate1 =
                        parseDate(oCurrent.Transactiondate);

                    const oDate2 =
                        parseDate(oNext.Transactiondate);

                    const iDifferenceInDays =
                        Math.abs(oDate2 - oDate1) /
                        (1000 * 60 * 60 * 24);

                    // ----------------------------------------
                    // Within 180 days = Contra
                    // ----------------------------------------

                    if (iDifferenceInDays <= 180) {

                        bContra = true;

                        break;
                    }
                }

                // Stop local checking if Contra found
                if (bContra) {
                    break;
                }
            }

            // =================================================
            // 3. API CONTRA CHECK
            // =================================================
            //
            // API is called ONLY when local check did NOT
            // find a Contra transaction.
            // =================================================

            if (!bContra) {

                for (const oTransaction of aContraTransactions) {

                    if (
                        !oTransaction.Transactiondate ||
                        !oTransaction.TransactionType
                    ) {
                        continue;
                    }

                    const zFilters = [
                        new Filter(
                            "Pernr",
                            FilterOperator.EQ,
                            sPernr
                        ),

                        new Filter(
                            "Transactiondate",
                            FilterOperator.EQ,
                            oTransaction.Transactiondate
                        ),

                        new Filter(
                            "TransactionType",
                            FilterOperator.EQ,
                            oTransaction.TransactionType
                        )
                    ];

                    try {

                        await new Promise((resolve, reject) => {

                            oModel.read("/CheckContraSet", {

                                filters: zFilters,

                                success: function (oData) {

                                    console.log(
                                        "Contra API response:",
                                        oData
                                    );

                                    if (
                                        oData.results &&
                                        oData.results.length > 0 &&
                                        oData.results[0].ContraFlag === "X"
                                    ) {

                                        bContra = true;
                                    }

                                    resolve();
                                },

                                error: function (oError) {

                                    console.error(
                                        "Contra API failed:",
                                        oError
                                    );

                                    reject(oError);
                                }
                            });

                        });

                    } catch (oError) {

                        console.error(
                            "Error while checking Contra API:",
                            oError
                        );
                    }

                    // Stop API calls if Contra found
                    if (bContra) {
                        break;
                    }
                }
            }

            // =================================================
            // 4. LOG RESULT
            // =================================================

            console.log("Delayed:", bDelayed);
            console.log("Contra:", bContra);
            console.log("Delayed Days:", iMaxDelayedDays);

            // =================================================
            // 5. RETURN RESULT
            // =================================================

            return {
                delayed: bDelayed,
                contra: bContra,
                delayedDays: iMaxDelayedDays
            };
        },
        onNatureOfSecurityChange: async function (oEvent) {
            await this.onComboboxChange(oEvent);
            let oModel = this.getModel();
            let that = this;
            let oViewModel = this.getModel("viewModel");
            let sNatureOfSecurity = oEvent.getSource().getSelectedKey();
            let oResourceBundle = this.getResourceBundle();
            if (!sNatureOfSecurity) {
                oViewModel.setProperty("/selectedTransactionHolding/Noofsecuritiesprev", "");
                oViewModel.setProperty("/selectedTransactionHolding/Noofsecuritiesheld", "");
                oViewModel.setProperty("/editable/holdings/Noofsecuritiesprev", false);
                return;
            }
            let aTableData = oViewModel.getProperty("/TransactionHolding") || [];
            let oExistingSecurity = aTableData.find(function (oItem) {
                return oItem.NatureOfSecurity === sNatureOfSecurity;
            });
            if (oExistingSecurity) {
                let sNoOfSecuritiesHeld = oExistingSecurity.Noofsecuritiesheld;
                oViewModel.setProperty(
                    "/selectedTransactionHolding/Noofsecuritiesprev",
                    sNoOfSecuritiesHeld
                );
                oViewModel.setProperty(
                    "/editable/holdings/Noofsecuritiesprev",
                    false
                );
                return;
            }
            let aFilters = [
                new Filter(
                    "SelfFlag",
                    FilterOperator.EQ,
                    "SELF"
                ),
                new Filter(
                    "Pernr",
                    FilterOperator.EQ,
                    oViewModel.getProperty("/formDetails/EmployeeId")
                ),
                new Filter(
                    "NatureOfSecurity",
                    FilterOperator.EQ,
                    sNatureOfSecurity
                )
            ];
            await new Promise(function (resolve, reject) {
                BusyIndicator.show(0);
                oModel.read("/PreviousSecuritiesSet", {
                    filters: aFilters,
                    success: function (oData) {
                        if (oData.results && oData.results.length > 0) {
                            let sSecurities = oData.results[0].NoOfSecuritiesheld;
                            let isForm8 = oData.results[0].FromForm8;
                            if (sSecurities !== "NO") {
                                if (isForm8 === "X") {
                                    messenger.confirm(
                                        oResourceBundle.getText("form8WarningTitle"),
                                        oResourceBundle.getText("form8WarningText"),
                                        oResourceBundle.getText("okBtnText"),
                                        null,
                                        function () {
                                            oViewModel.setProperty(
                                                "/selectedTransactionHolding/Noofsecuritiesprev",
                                                Number(sSecurities).toString()
                                            );
                                            that.updateNoOfSecuirites(oEvent);
                                            oViewModel.setProperty(
                                                "/editable/holdings/Noofsecuritiesprev",
                                                true
                                            );
                                        }.bind(this)
                                    );
                                } else {
                                    oViewModel.setProperty(
                                        "/selectedTransactionHolding/Noofsecuritiesprev",
                                        Number(sSecurities).toString()
                                    );
                                    oViewModel.setProperty(
                                        "/editable/holdings/Noofsecuritiesprev",
                                        false
                                    );
                                }
                            } else {
                                oViewModel.setProperty("/selectedTransactionHolding/Noofsecuritiesprev", "");
                                oViewModel.setProperty("/editable/holdings/Noofsecuritiesprev", true);
                            }
                        } else {
                            oViewModel.setProperty(
                                "/selectedTransactionHolding/Noofsecuritiesprev",
                                ""
                            );
                            oViewModel.setProperty(
                                "/editable/holdings/Noofsecuritiesprev",
                                true
                            );
                        }
                        BusyIndicator.hide();
                        that.updateNoOfSecuirites(oEvent);
                        resolve();
                    },
                    error: function (oError) {
                        BusyIndicator.hide();
                        oViewModel.setProperty(
                            "/editable/holdings/Noofsecuritiesprev",
                            true
                        );
                        reject(oError);
                    }
                });
            });
        },
        //Start of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
        onAmountChange: function (oEvent) {
            const oSrc = oEvent.getSource();
            const sValue = oEvent.getParameter("value") ?? "";
            const oViewModel = this.getModel("viewModel");
            const oResourceBundle = this.getResourceBundle();
            const oFormatter = NumberFormat.getCurrencyInstance();
            const sPath = oSrc.data("path");
            if (!sPath) {
                return;
            }
            const sField = sPath.substring(sPath.lastIndexOf("/") + 1);
            const sValueStatePath = "/valueState/" + sField;
            const sValueStateTextPath = "/valueStateText/" + sField;
            if (sValue.trim() === "") {
                oViewModel.setProperty(sPath, "");
                oViewModel.setProperty(sValueStatePath, "None");
                oViewModel.setProperty(sValueStateTextPath, "");
                return;
            }
            let sParsedValue = sValue;
            if (sParsedValue.includes("INR")) {
                const aParsed = oFormatter.parse(sParsedValue);
                sParsedValue = aParsed ? aParsed[0].toString() : "";
            }
            const oRegex = /^\d+(\.\d{0,2})?$/;
            if (!oRegex.test(sParsedValue)) {
                oViewModel.setProperty(sPath, "");
                oViewModel.setProperty(sValueStatePath, "Error");
                oViewModel.setProperty(sValueStateTextPath, oResourceBundle.getText("errMsgPositiveValue"));
                messenger.error(oResourceBundle.getText("errMsgPositiveValue"));
                return;
            }
            const sFormattedValue = parseFloat(sParsedValue).toFixed(2).toString();
            oViewModel.setProperty(sPath, sFormattedValue);
            oViewModel.setProperty(sValueStatePath, "None");
            oViewModel.setProperty(sValueStateTextPath, "");
            oSrc.setValue(formatter.formatAmountToINR(sFormattedValue));
        },
        //End of Change: 06.11.2026: Balamurugan : Declaration added and total value label change
    });
});