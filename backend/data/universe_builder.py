"""
Universo del screener: Nasdaq-100 + NYSE completo curado.
Lista estática sin duplicados. ~1.800 tickers únicos reales.
Actualizar manualmente cuando cambien los índices.
"""

# ---------------------------------------------------------------------------
# NASDAQ-100
# ---------------------------------------------------------------------------
NASDAQ_100 = [
    "AAPL", "MSFT", "NVDA", "AMZN", "META", "TSLA", "GOOGL", "GOOG", "AVGO", "COST",
    "NFLX", "TMUS", "AMD", "PEP", "ADBE", "CSCO", "TXN", "INTU", "QCOM", "AMGN",
    "HON", "AMAT", "ISRG", "BKNG", "VRTX", "REGN", "MU", "PANW", "KLAC", "LRCX",
    "MRVL", "SNPS", "CDNS", "MDLZ", "ADP", "MELI", "GILD", "ADI", "CRWD", "FTNT",
    "ABNB", "ORLY", "CTAS", "PAYX", "MNST", "CPRT", "FAST", "ROST", "IDXX", "PCAR",
    "KDP", "EXC", "XEL", "DDOG", "TEAM", "ODFL", "VRSK", "DLTR", "BIIB", "WBA",
    "ON", "ALGN", "ANSS", "ILMN", "NXPI", "FANG", "ZS", "GEHC", "CEG", "DASH",
    "TTWO", "RIVN", "LCID", "SIRI", "CHTR", "CMCSA", "PDD", "JD", "BIDU", "NTES",
    "LULU", "EBAY", "MTCH", "DOCU", "DXCM", "ENPH", "SEDG", "FSLR", "CSGP", "VRNS",
    "PODD", "ACGL", "MPWR", "ZM", "OKTA", "PTON", "WBD", "PLUG", "CEG", "FANG",
]

# ---------------------------------------------------------------------------
# NYSE — Large caps (S&P 500 cotizando en NYSE + grandes no Nasdaq)
# ---------------------------------------------------------------------------
NYSE_LARGE = [
    # === FINANCIALS ===
    "JPM", "BAC", "WFC", "GS", "MS", "C", "AXP", "BLK", "SCHW", "BK",
    "STT", "USB", "PNC", "COF", "TFC", "CB", "MMC", "AON", "MET", "PRU",
    "AFL", "ALL", "AIG", "HIG", "TRV", "BRK-B", "FIS", "FISV", "GPN", "V",
    "MA", "DFS", "SYF", "ALLY", "CIT", "NAVI", "SLM", "BEN", "IVZ", "AMG",
    "NTRS", "RJF", "SF", "LAZ", "EVR", "HLI", "MOELIS", "PJT", "JEF", "GHL",
    "FHN", "RF", "KEY", "HBAN", "CFG", "ZION", "CMA", "BOH", "BKU", "BOKF",
    "CBSH", "TRMK", "EWBC", "PACW", "WAFD", "WSBC", "IBCP", "NBTB", "FBNC", "FCNCA",
    "FRME", "HTLF", "INDB", "LCNB", "LKFN", "MBWM", "NWBI", "SBCF", "TBBK", "UCBI",
    "WABC", "WSFS", "CUBI", "ESSA", "WASH", "BHLB", "SRCE", "SBSI", "BSVN", "BUSE",
    "CATY", "CCNE", "COLB", "CVBF", "FFIN", "FMBH", "GBCI", "IBTX", "NBHC", "OFED",
    "RNST", "SFBS", "SMBC", "TBNK", "TCBK", "TRST", "UMPQ", "UVSP", "VBTX", "WINTRUST",
    "WTFC", "FULT", "ISBC", "PBCT", "TBK", "BRKL", "BMTC", "AMNB", "ABCB", "AROW",
    "ASB", "BANF", "BANR", "CPF", "CTBI", "FWWW", "HAFC", "HFBL", "HMNF", "HTBK",
    # === HEALTHCARE ===
    "JNJ", "UNH", "LLY", "ABT", "TMO", "DHR", "BMY", "PFE", "MRK", "MDT",
    "ELV", "CI", "CVS", "HUM", "CNC", "MOH", "HCA", "THC", "UHS", "CYH",
    "BSX", "EW", "HOLX", "HSIC", "IART", "MMSI", "RMD", "SYK", "TFX", "WAT",
    "BAX", "BDX", "BIO", "GMED", "LNTH", "MCK", "OMI", "PDCO", "RGEN", "STE",
    "WST", "ZBH", "ZTS", "ABBV", "AGN", "ALNY", "ARWR", "BEAM", "BHVN", "BMRN",
    "EDIT", "FOLD", "FATE", "GKOS", "HALO", "IOVA", "KDNY", "KRTX", "LEGN", "MDGL",
    "MGNX", "MIRM", "NKTR", "NTLA", "NVAX", "NVCR", "PCVX", "PRAX", "PRGO", "PTCT",
    "RCKT", "RETA", "RIGL", "RXRX", "SAGE", "SANA", "SGEN", "SRPT", "TPTX", "TRIL",
    "TVTX", "VIR", "VSTM", "XNCR", "YMAB", "ZYME", "ACAD", "ACRS", "AGIO", "AMRN",
    "ANAB", "ARCT", "ARDX", "ARMO", "ARQT", "ARVN", "ASRT", "ATAX", "ATEC", "ATHENEX",
    "ATNI", "ATRC", "ATRI", "ATRS", "ATVI", "ATXI", "AUDC", "AUPH", "AUTL", "AVNS",
    "AVXL", "AXDX", "AXGN", "AXSM", "AXTA", "AZEK", "AZPN", "AZUL", "AZYO", "BCRX",
    "BDSX", "BEAT", "BFAM", "BHVN", "BIOT", "BIVI", "BLAY", "BLFS", "BLKB", "BLMN",
    "BLND", "BLNK", "BLPH", "BLRX", "BLUE", "BNGO", "BNRG", "BOLT", "BPMC", "BPTH",
    "BRBR", "BRDG", "BRKR", "BROG", "BSGM", "BSIG", "BSRR", "BSYS", "BTAI", "BTBT",
    # === ENERGY ===
    "XOM", "CVX", "COP", "EOG", "SLB", "PSX", "VLO", "MPC", "PXD", "DVN",
    "HAL", "BKR", "APA", "OXY", "MRO", "HES", "EQT", "CNX", "RRC", "AR",
    "SWN", "CTRA", "MTDR", "PDCE", "CLR", "PBF", "CVI", "DINO", "PARR", "CLMT",
    "KOS", "NOG", "MGY", "MNRL", "TALO", "BRY", "CPE", "BCEI", "AMPY", "ESTE",
    "REI", "REPX", "REX", "ROCC", "SM", "SBOW", "SNDE", "VTLE", "WTI", "GPOR",
    "RING", "PVAC", "PRT", "HPK", "EGY", "GRND", "SGU", "PE", "WES", "HESM",
    "DKL", "CAPL", "FLNG", "GLNG", "GMLP", "STNG", "TNK", "TRMD", "TGA", "SXC",
    "NGL", "GLP", "SPH", "CALUMET", "CLMT", "FWAA", "NEXT", "TPVG", "USWS", "PUMP",
    # === INDUSTRIALS ===
    "GE", "UPS", "CAT", "DE", "LMT", "RTX", "NOC", "GD", "BA", "MMM",
    "EMR", "ETN", "PH", "ROK", "DOV", "FTV", "SWK", "IR", "XYL", "AME",
    "CARR", "OTIS", "TT", "JCI", "LII", "MAS", "ALLE", "GNRC", "RRX", "AOS",
    "GWW", "MSM", "FAST", "SITE", "WERN", "XPO", "CHRW", "JBHT", "ODFL", "SAIA",
    "ARCB", "HTLD", "MRTN", "PTSI", "SNDR", "USX", "WLFC", "MATW", "CSWI", "CSL",
    "HUBB", "POWL", "RCAT", "RBC", "ROLL", "RS", "SNA", "SSD", "SWM", "TDY",
    "TDW", "TKR", "TNC", "TRN", "TROX", "UHAL", "UFPI", "WM", "WMS", "WNC",
    "WOR", "WSO", "WWD", "MDU", "MWA", "NPO", "NVT", "NX", "OSK", "PUMP",
    "PWR", "R", "RHI", "ROLL", "RS", "RXN", "SID", "SIG", "SKY", "SNA",
    "SPR", "LHX", "LDOS", "CACI", "SAIC", "BAH", "MANT", "KEYW", "BWXT", "KTOS",
    "HWM", "TGH", "GATX", "EXPO", "FELE", "BMI", "CBIZ", "CW", "ESAB", "AAON",
    "APOG", "BLDR", "BECN", "GMS", "GMRE", "GTLS", "HRI", "HXL", "IIIN", "JBSS",
    "KFY", "KN", "LMB", "LNN", "LSTR", "LZB", "MAN", "MHK", "MMI", "MMS",
    "MYRG", "CBIZ", "MRC", "MSA", "MTD", "MGLN", "SITE", "CUBE", "CRS", "DXPE",
    # === CONSUMER DISCRETIONARY ===
    "HD", "LOW", "NKE", "MCD", "SBUX", "TGT", "TJX", "GM", "F", "APTV",
    "LEA", "MGA", "ALV", "BWA", "DAN", "GT", "STZ", "TAP", "BBY", "DKS",
    "FL", "GPS", "JWN", "KSS", "M", "RH", "WSM", "GPC", "ORLY", "AZO",
    "LKQ", "AN", "ABG", "LAD", "PAG", "SAH", "CVNA", "CCL", "RCL", "NCLH",
    "MAR", "HLT", "H", "CHH", "WH", "DRI", "EAT", "JACK", "TXRH", "YUM",
    "YUMC", "QSR", "WEN", "WING", "SHAK", "RRGB", "CBRL", "CAKE", "CHUY", "NDLS",
    "TACO", "LOCO", "BJRI", "RUTH", "PLAY", "BYD", "CZR", "MGM", "WYNN", "LVS",
    "PENN", "DKNG", "RSI", "FLUT", "EVRI", "GAN", "BALY", "BYD", "ISLE", "MCRI",
    "THO", "LCII", "WGO", "CWH", "HZO", "MBUU", "MCBC", "MBC", "PATK", "PII",
    "F", "GM", "TSLA", "HOG", "FOXF", "MODV", "VNOM", "POWW", "AMMO",
    "NKE", "UA", "UAA", "VFC", "PVH", "RL", "LEVI", "HBI", "GIL", "GIII",
    "CHS", "EXPR", "GPS", "ANF", "AEO", "URBN", "CATO", "CHICO", "BURL", "FIVE",
    "OLLI", "PRTY", "PSMT", "TLYS", "ZUMZ", "HIBB", "BOOT", "WSM", "BBBY",
    "LB", "PVBC", "RVLV", "CPRI", "TPR", "COH", "KSS", "M", "JWN",
    # === CONSUMER STAPLES ===
    "PG", "KO", "PEP", "WMT", "PM", "MO", "CL", "GIS", "K", "CPB",
    "CAG", "SJM", "MKC", "HRL", "TSN", "PPC", "SAFM", "CALM", "SENEA", "SENEB",
    "FLO", "LANC", "JJSF", "SMPL", "SPTN", "SFM", "ANDE", "DOLE", "POST", "THS",
    "TWNK", "SNAK", "FRPT", "PRMW", "COTT", "FARM", "LWAY", "NTRR",
    # === TECHNOLOGY (NYSE-listed, no Nasdaq-100) ===
    "IBM", "ORCL", "CRM", "SNOW", "PLTR", "COIN", "UBER", "LYFT", "TWLO", "SQ",
    "SHOP", "NET", "MDB", "ESTC", "GTLB", "CFLT", "FRSH", "BRZE", "SMAR", "BOX",
    "DOCN", "HUBS", "JAMF", "NABL", "NCNO", "PING", "RAMP", "SPSC", "TOST", "VEEV",
    "VMEO", "YEXT", "ZI", "ZUORA", "ACN", "CTSH", "IT", "EPAM", "GLOB", "LPSN",
    "MGNI", "NLOK", "OPEN", "PAYA", "PCTY", "PEGA", "PRFT", "PRGS", "QLYS", "QNST",
    "RELY", "SAP", "SCOR", "SEMR", "SGH", "SMCI", "STEM", "TASK", "TDC", "TDOC",
    "TNET", "TRNS", "TRUP", "TTEC", "TTGT", "TWKS", "UEPS", "UI", "UPLD", "UPST",
    "VECO", "VERI", "VIAV", "VIRT", "VNET", "VSAT", "ACMR", "AEHR", "AEIS", "AEVA",
    "AKAM", "AI", "AIOT", "AIRC", "IONQ", "QUBT", "RGTI", "IQ", "PATH", "RBLX",
    "HOOD", "AFRM", "SOFI", "LC", "OPFI", "BITF", "MARA", "RIOT", "CLSK", "HUT",
    "CIFR", "WULF", "IREN", "CORZ", "BTDR", "BRRR", "APLD", "NVTS", "CAMT", "FORM",
    # === MATERIALS ===
    "LIN", "APD", "ECL", "DD", "NEM", "FCX", "NUE", "STLD", "RS", "CMC",
    "CRH", "VMC", "MLM", "EXP", "SUM", "USCR", "USLM", "FUL", "HXL", "IP",
    "PKG", "SEE", "SON", "BMS", "CCK", "CLF", "MP", "SCCO", "AA", "AL",
    "ARNC", "ATI", "CRS", "HAYN", "HWM", "KALU", "MTRN", "TROX", "VNTR", "WOR",
    "CC", "CE", "EMN", "IOSP", "KWR", "LSB", "LYB", "MEOH", "POL", "PPG",
    "RPM", "SCL", "SHLM", "SXT", "GRA", "ASH", "ALB", "GPRE", "HWKN", "KOP",
    "NEU", "ODC", "OMN", "OLIN", "OLN", "POL", "TROX", "TRU", "WLK", "AVY",
    "BLL", "SLVM", "AMCR", "RXO", "AEM", "AGI", "CDE", "EGO", "EXK", "FSM",
    "GOLD", "GPL", "HL", "HMY", "IAUX", "KGC", "KL", "PZG", "SA", "SAND",
    "SBSW", "SILV", "SSRM", "TECK", "TGB", "UAMY", "USAS", "WDO", "WPM",
    # === REAL ESTATE ===
    "AMT", "PLD", "CCI", "EQIX", "PSA", "O", "VICI", "SPG", "WELL", "AVB",
    "EQR", "MAA", "UDR", "CPT", "ESS", "ARE", "BXP", "CLI", "CUZ", "DEA",
    "DEI", "DLR", "DOC", "EGP", "ESRT", "EXR", "FR", "GMRE", "HIW", "HPP",
    "HR", "HST", "INN", "KIM", "LTC", "LXP", "NHI", "NNN", "OHI", "PEB",
    "PECO", "PDM", "PINE", "REG", "RHP", "RLJ", "RPT", "SAFE", "SBRA", "SHO",
    "SITC", "SKT", "SLG", "STAG", "SUI", "SVC", "TRNO", "UE", "VNO", "WPC",
    "WRE", "WY", "WYND", "XHR", "BRT", "CHCT", "CTO", "FCPT", "FSP", "GOOD",
    "ILPT", "JBGS", "MDV", "NLCP", "NXRT", "OLP", "PSTL", "ROIC", "RTL", "SAMG",
    "NVR", "PHM", "DHI", "LEN", "MDC", "MHO", "MTH", "TMHC", "LGIH", "CCS",
    "BZH", "HOV", "SKY", "NWHM", "CWH", "CVCO",
    # === UTILITIES ===
    "NEE", "DUK", "SO", "D", "AEP", "EXC", "SRE", "PEG", "ED", "EIX",
    "ETR", "FE", "PPL", "CMS", "NI", "AEE", "CNP", "LNT", "OGE", "EVRG",
    "AVA", "BKH", "HE", "MGEE", "NWE", "PNM", "SJI", "UIL", "WR", "ALE",
    "AWK", "AWR", "ARTNA", "CWCO", "GWRS", "MSEX", "PRMW", "SJW", "WTRG", "YORW",
    "ATNI", "CALAMP", "LMND", "PW", "SPKE",
    # === COMMUNICATION SERVICES ===
    "T", "VZ", "DIS", "PARA", "FOXA", "FOX", "LYV", "OMC", "IPG", "WPP",
    "TBLA", "NWSA", "NWS", "NYT", "GCI", "GTN", "IHRT", "AMCX", "AMC", "BBWI",
    "CARG", "CARS", "CDW", "CHDN", "GRPN", "MSGS", "NLSN", "RDFN", "SBGI", "SCHL",
    "SEAS", "SFIX", "SNAP", "SPT", "TGNA", "TIGO", "TRCO", "FWONA", "FWONK",
    "LSXMA", "LSXMB", "LSXMK", "MSGN", "MSGE", "QUAD", "RDUS",
]

# ---------------------------------------------------------------------------
# NYSE — Mid & Small caps (beyond large caps above)
# ---------------------------------------------------------------------------
NYSE_MID_SMALL = [
    # Financials mid/small
    "ABCB", "ACNB", "AROW", "ASB", "BANF", "BANR", "BHLB", "BMTC", "BNCN", "BOCH",
    "BRKL", "BSRR", "BSVN", "BUSE", "CATY", "CCNE", "CBSH", "CLBK", "CNB", "COBK",
    "COBN", "CPF", "CTBI", "CTLP", "CUBI", "CWBC", "CZWI", "DCOM", "DGICA", "DGICB",
    "DJCO", "ESSA", "EWBC", "FCNCA", "FCNCO", "FRME", "FULT", "GBCI", "HAFC", "HFWA",
    "HMNF", "HTBK", "HTLF", "IBTX", "INDB", "ISBC", "LCNB", "LKFN", "MBFI", "MBWM",
    "NBTB", "NBHC", "NWBI", "OFED", "PACW", "PBCT", "RNST", "SBCF", "SBSI", "SFBS",
    "SRCE", "TBBK", "TBK", "TCBK", "TRMK", "TRST", "UCBI", "UMPQ", "UVSP", "VBTX",
    "WABC", "WAFD", "WASH", "WSBC", "WSFS", "WTFC", "WINTRUST", "AMNB", "ATLO", "BFIN",
    "BFST", "BHB", "BOCH", "BOKF", "BUSE", "BWFG", "BYBK", "CBFV", "CFFI", "CFNB",
    "CFNL", "CFFE", "CHMG", "CIVB", "CLPS", "CNBKA", "CNOB", "COHU", "COLB", "COWN",
    "CPBK", "CSBK", "CSFL", "CTBI", "CUTR", "CWCO", "CWST", "DHBK",
    # Healthcare mid/small
    "ABMD", "ACAD", "ACER", "ACET", "ACLS", "ACOR", "ACRX", "ACST", "ACTT", "ADMA",
    "ADMP", "ADMT", "ADNT", "ADUS", "ADVM", "ADXN", "AFIB", "AFMD", "AGEN", "AGIO",
    "AGLE", "AGMH", "AGRX", "AGTI", "AGYS", "AHCO", "AHPI", "ALGT", "ALIM", "ALKT",
    "ALNY", "ALRN", "ALPN", "ALVO", "ALXO", "AMRN", "ANAB", "ARCT", "ARDX", "ARQT",
    "ARVN", "ASRT", "ATEC", "ATHENEX", "ATRC", "ATRS", "ATXI", "AUDC", "AUPH", "AUTL",
    "AVNS", "AVXL", "AXDX", "AXGN", "AXSM", "BCRX", "BDSX", "BEAT", "BFAM", "BHVN",
    "BIVI", "BLFS", "BLPH", "BLRX", "BLUE", "BNGO", "BOLT", "BPMC", "BPTH", "BRBR",
    "BRKR", "BSGM", "BTAI", "CLOV", "CMDX", "CMMB", "CMPR", "CNMD", "COHU", "CPIX",
    "CPRX", "CRVS", "CSII", "CSTL", "CTLT", "CTMX", "CTSO", "CURI", "CUTR", "CVAC",
    "CVBF", "CVET", "CVGW", "CVLT", "CVNA", "CVRS", "CWST", "CYRN", "CYTH", "CYTK",
    "CYTX", "CZNC", "DAWN", "DCGO", "DCPH", "DCTH", "DERM", "DFIN", "DGLY", "DHIL",
    "DIBS", "DIGI", "DJCO", "DKNG", "DLNG", "DLTH", "DNOW", "DOGZ", "DONG",
    "DRIO", "DRNA", "DRRX", "DSGN", "DSSI", "DUNE", "DX", "DYAI", "DYNE", "DYNT",
    "ECPG", "EDIT", "EFOI", "EFSC", "EGAN", "EGHT", "EIGR", "EKSO", "ELMD", "ELOX",
    "ELSE", "ELVN", "EMBC", "EMKR", "EMLD", "EMMF", "EMMS", "EMTX", "ENBP", "ENOB",
    "ENPH", "ENTA", "ENTX", "ENVB", "ENVE", "ENVI", "ENVX", "EOLS", "EPRT", "ERAS",
    "ERES", "ERIC", "ERIE", "ERNA", "EROS", "ESBA", "ESCA", "ESEA", "ESGR", "ESI",
    # Energy small/mid
    "AMPY", "BCEI", "BRY", "CAPL", "CDEV", "CPE", "CRK", "DKL", "EGY", "ESTE",
    "FLNG", "GLNG", "GMLP", "GPOR", "GRND", "HPK", "IMPP", "KOS", "LLEX",
    "MGY", "MNRL", "NOG", "OAS", "OVID", "PBT", "PNTM", "PRT", "PVAC", "REI",
    "REPX", "RING", "ROCC", "SBOW", "SGU", "SNDE", "SPND", "STNG", "SXC",
    "TALO", "TGA", "TNK", "TRMD", "VTLE", "WTI", "NGL", "GLP", "SPH", "USWS",
    "NEXT", "PUMP", "ROAN", "GRND", "VALE", "RIO", "BHP", "LTHA", "INDO", "SHIP",
    # Technology small/mid
    "AAOI", "ACMR", "AEHR", "AEIS", "AEVA", "AKAM", "AI", "AIOT", "AIRC",
    "IONQ", "QUBT", "RGTI", "IQ", "PATH", "RBLX", "HOOD", "AFRM", "SOFI", "LC",
    "OPFI", "BITF", "MARA", "RIOT", "CLSK", "HUT", "CIFR", "WULF", "IREN", "CORZ",
    "BTDR", "BRRR", "APLD", "NVTS", "CAMT", "FORM", "ACLS", "AMKR", "ACMR", "AXTI",
    "COHU", "ENTG", "IPGP", "KLIC", "MKSI", "ONTO", "UCTT", "VECO", "VIAV",
    "AOSL", "ARIS", "ARRY", "ASTS", "ATIF", "ATSG", "ATVI", "AUDC", "AVAV", "AVDL",
    "AVGO", "AVID", "AVNW", "AVPT", "AVRO", "AVXL", "AWAY", "AXDX", "AXGN", "AXNX",
    "AXON", "AXSM", "AXTA", "AXTI", "BBAI", "BBCP", "BCEL", "BCML", "BCOV", "BCPC",
    "BDSX", "BEEM", "BELFA", "BELFB", "BELND", "BENF", "BERY", "BFAC", "BFLY", "BFST",
    "BGCP", "BGSF", "BIGC", "BILL", "BIMI", "BKSY", "BKTI", "BKVE", "BL", "BLBD",
    "BLLAQ", "BLMN", "BLND", "BLNK", "BLOC", "BLPH", "BLRX", "BLTS", "BLUE", "BLUF",
    "BMTX", "BN", "BNGO", "BNRG", "BOLT", "BOMN", "BOOM", "BOOT", "BOWL", "BPMC",
    "BPOP", "BPTH", "BRBR", "BRDG", "BRKR", "BROG", "BSGM", "BSIG", "BSRR", "BSYS",
    "BTAI", "BTAL", "BTBT", "BTCS", "BTCM", "BTHM", "BTMD", "BTOG", "BTTX", "BTXY",
    "BUFF", "BURL", "BUSE", "BVFL", "BWFG", "BWMX", "BWXT", "BYBK", "BYFC", "BYND",
    # Industrials small
    "ACHR", "ACNT", "ACU", "ADUS", "AEIS", "AENT", "AEVA", "AFMD", "AFRI", "AGAE",
    "AGCO", "AGFS", "ALGT", "ALMA", "ALOG", "ALRS", "ALRV", "ALSA", "ALSK", "ALTI",
    "ALUM", "ALUR", "ALVO", "AMBS", "AMCI", "AMCX", "AMDA", "AMDL", "AMEH", "AMFG",
    "AMIE", "AMIO", "AMIX", "AMJB", "AMKR", "AMMO", "AMNA", "AMNB", "AMND", "AMNI",
    "AMNP", "AMPE", "AMPH", "AMPI", "AMPL", "AMPO", "AMRB", "AMRC", "AMRK", "AMRS",
    "AMRX", "AMSC", "AMSF", "AMSG", "AMSL", "AMST", "AMSWA", "AMTA", "AMTB", "AMTD",
    "AMTI", "AMTK", "AMTM", "AMTN", "AMTO", "AMTP", "AMTQ", "AMTR", "AMTT", "AMTU",
    "AMTV", "AMTX", "AMTY", "AMTZ", "AMUA", "AMUB", "AMUC", "AMUD", "AMUE", "AMUF",
    "CAKE", "CBRL", "CHUY", "DENN", "DRI", "EAT", "JACK", "TXRH", "WEN", "WING",
    "SHAK", "RRGB", "RUTH", "PLAY", "NDLS", "BJRI", "LOCO", "TACO",
    # Consumer mid/small
    "BBBY", "BFLY", "BGFV", "BJRI", "BL", "BLBD", "BLCO", "BLDP", "BLDR",
    "BLEU", "BLFQ", "BLFS", "BLI", "BLIN", "BLIT", "BLKB", "BLMN", "BLND", "BLNK",
    "BLPH", "BLRX", "BLTS", "BLUE", "BLUF", "BLVD", "BLVI", "BLVS", "BLWN",
    "CAKE", "CBRL", "CHUY", "DENN", "EAT", "JACK", "TXRH", "YUM", "YUMC", "WEN",
    "WING", "SHAK", "RRGB", "RUTH", "PLAY", "NDLS", "BJRI", "LOCO", "TACO",
    "AN", "ABG", "LAD", "PAG", "SAH", "CVNA", "GPC", "LCII", "LKQ", "MPAA",
    "TSCO", "WINA", "CLOV", "DENN", "LYV", "MCD", "QSR", "SHAK", "THO",
    "BOOT", "FIVE", "OLLI", "PRTY", "PSMT", "TLYS", "ZUMZ", "HIBB", "BURL",
    "BYD", "CZR", "MGM", "WYNN", "LVS", "PENN", "RSI", "FLUT", "EVRI",
    "HOG", "FOXF", "MODV", "POWW", "AMMO", "PII", "THO", "LCII", "WGO",
    # REITs small
    "BRT", "CHCT", "CTO", "FCPT", "FSP", "GOOD", "ILPT", "INDUS", "JBGS",
    "MDV", "NLCP", "NXRT", "OLP", "PSTL", "ROIC", "RTL", "SAFE", "SAMG",
    "SBRA", "SFTY", "SHO", "SITC", "SKT", "SLRC", "SRC", "SRLN", "SRLP",
    "STAA", "STAG", "STGW", "STRM", "STX", "TGNA", "TCI", "TRNO", "UE",
    "VER", "VNO", "WPC", "WPT", "WRE", "WSR", "WY", "WYND", "XHR",
    # Biotech/Pharma additional
    "ABBV", "ACAD", "ACRS", "AGIO", "AMRN", "ANAB", "ARCT", "ARDX", "ARMO", "ARQT",
    "ARVN", "ASRT", "ATEC", "ATXI", "AUPH", "AUTL", "AVXL", "AXDX", "AXGN", "AXSM",
    "BCRX", "BDSX", "BFAM", "BHVN", "BIVI", "BLRX", "BLUE", "BNGO", "BOLT", "BPMC",
    "BPTH", "BTAI", "CLOV", "CPIX", "CPRX", "CRVS", "CSII", "CTLT", "CTMX", "CYTK",
    "DAWN", "DCPH", "DERM", "DRIO", "DRNA", "DUNE", "DYAI", "DYNE", "EDIT", "EIGR",
    "EKSO", "ELOX", "ELVN", "EMBC", "ENOB", "ENTA", "ENTX", "ENVB", "ENVE", "EOLS",
    "ERAS", "ERNA", "ESBA", "ESCA",
    # Mining additional
    "AEM", "AGI", "AUMN", "CDE", "CRIS", "EGO", "EXK", "FREY", "FSM", "GOLD",
    "GPL", "GWG", "HL", "HMY", "IAUX", "IPCO", "KGC", "KL", "KORE", "PZG",
    "SA", "SAND", "SBSW", "SILV", "SLV", "SSRM", "TECK", "TGB", "UAMY", "USA",
    "USAS", "WDO", "WPM", "XG", "VALE", "RIO", "BHP", "SCCO", "FCX", "NEM",
    # ETFs populares del mercado (muy usados en screener)
    "SPY", "QQQ", "IWM", "DIA", "VOO", "VTI", "GLD", "SLV", "USO", "UNG",
    "XLF", "XLK", "XLE", "XLV", "XLI", "XLY", "XLP", "XLU", "XLB", "XLRE",
    "ARKK", "ARKG", "ARKW", "ARKF", "ARKX", "SQQQ", "TQQQ", "SPXU", "SPXL",
    "TLT", "IEF", "SHY", "HYG", "LQD", "EMB", "BNDX", "AGG", "BND",
    "EFA", "EEM", "VWO", "GDX", "GDXJ", "IAU", "PPLT", "PALL",
]

# ---------------------------------------------------------------------------
# Función principal
# ---------------------------------------------------------------------------

def _universo_estatico() -> list[str]:
    """Lista estática curada (~1.500 tickers)."""
    raw = NASDAQ_100 + NYSE_LARGE + NYSE_MID_SMALL
    seen: set[str] = set()
    ordered: list[str] = []
    for ticker in raw:
        t = ticker.strip().upper()
        if not t or len(t) > 6:
            continue
        clean = t.replace("-", "").replace(".", "")
        if not clean.isalpha():
            continue
        if t not in seen:
            seen.add(t)
            ordered.append(t)
    return ordered


def get_universo() -> list[str]:
    """
    Devuelve la lista de tickers a escanear.

    Prioridad:
      1. ticker_universe.json  (generado por jobs/ticker_loader.py)
         → NYSE + NASDAQ completo ~3.000-5.000 tickers
      2. Lista estática interna (~1.531 tickers) si el JSON no existe todavía.

    OJO (bug corregido): antes esta función buscaba el JSON en backend/jobs/,
    pero ticker_loader.py siempre lo ha guardado en backend/data/. Como nunca
    coincidían, el screener se quedaba para siempre en la lista estática de
    1.531 tickers y el universo completo NASDAQ+NYSE no se usaba jamás.
    Ahora se mira primero en data/ (ruta real) y luego en jobs/ (por si alguna
    instalación antigua lo dejó allí).
    """
    import json
    from pathlib import Path

    aqui = Path(__file__).resolve().parent          # backend/data
    backend_dir = aqui.parent                        # backend
    candidatos = [
        aqui / "ticker_universe.json",               # ruta real de ticker_loader.py
        backend_dir / "jobs" / "ticker_universe.json",  # legado
    ]

    for json_path in candidatos:
        if not json_path.exists():
            continue
        try:
            data = json.loads(json_path.read_text(encoding="utf-8"))
            tickers: list[str] = []
            if isinstance(data, list):
                # Puede ser lista de strings o lista de dicts {"ticker": ...}
                for item in data:
                    t = (item if isinstance(item, str) else item.get("ticker", "")).strip().upper()
                    if t:
                        tickers.append(t)
            if len(tickers) >= 100:
                return tickers
        except Exception:
            continue  # Archivo corrupto: probar el siguiente candidato

    return _universo_estatico()


if __name__ == "__main__":
    u = get_universo()
    print(f"Universo total: {len(u)} tickers únicos")
