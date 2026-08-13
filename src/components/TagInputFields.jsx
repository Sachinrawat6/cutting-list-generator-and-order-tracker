import React from 'react'

const TagInputFields = ({ trackingId, styleNumber, setStyleNumber, addManual, setTrackingId, ref, selectedSize, setSelectedSize, }) => {
    return (
        <div>
            <div className="bg-gray-50 p-5 rounded-lg border border-gray-200">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Generate New Tag</h3>

                <div className="space-y-4">


                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Scan Tracking ID / Invoice ID</label>
                        <input
                            type="text"
                            ref={ref}
                            value={trackingId}
                            onChange={(e) => setTrackingId(e.target.value)}
                            placeholder="Scan or enter Tracking ID"
                            className="w-full py-2.5 px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                        />
                    </div>

                    <div className="relative flex items-center">
                        <div className="flex-grow border-t border-gray-300"></div>
                        <span className="flex-shrink mx-4 text-gray-500 font-medium text-sm">OR</span>
                        <div className="flex-grow border-t border-gray-300"></div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Enter Style Number</label>
                        <input
                            type="number"
                            value={styleNumber}
                            onChange={(e) => setStyleNumber(e.target.value)}
                            placeholder="Enter style number"
                            className="w-full py-2.5 px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Select Size</label>
                        <select
                            value={selectedSize}
                            onChange={(e) => setSelectedSize(e.target.value)}
                            className="w-full py-2.5 px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                        >
                            <option value="">Select Size</option>
                            <option value="XXS">XXS</option>
                            <option value="XS">XS</option>
                            <option value="S">S</option>
                            <option value="M">M</option>
                            <option value="L">L</option>
                            <option value="XL">XL</option>
                            <option value="2XL">2XL</option>
                            <option value="3XL">3XL</option>
                            <option value="4XL">4XL</option>
                            <option value="5XL">5XL</option>
                        </select>
                    </div>

                    <button onClick={addManual} className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2">
                        Add
                    </button>
                </div>
            </div>
        </div>
    )
}

export default TagInputFields