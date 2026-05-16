sap.ui.require(
    [
        'sap/fe/test/JourneyRunner',
        'invoicemonitor/test/integration/FirstJourney',
		'invoicemonitor/test/integration/pages/InvoicesList',
		'invoicemonitor/test/integration/pages/InvoicesObjectPage'
    ],
    function(JourneyRunner, opaJourney, InvoicesList, InvoicesObjectPage) {
        'use strict';
        var JourneyRunner = new JourneyRunner({
            // start index.html in web folder
            launchUrl: sap.ui.require.toUrl('invoicemonitor') + '/index.html'
        });

       
        JourneyRunner.run(
            {
                pages: { 
					onTheInvoicesList: InvoicesList,
					onTheInvoicesObjectPage: InvoicesObjectPage
                }
            },
            opaJourney.run
        );
    }
);